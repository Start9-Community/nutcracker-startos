"""Run against the patched Nutcracker runtime. Uses only in-memory wallet fixtures."""
import asyncio
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from cashu.payment import onchain_phoenixd as sweep
from cashu.payment.onchain import BdkOnchainBackend


class SweepPolicy(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.backend = object.__new__(sweep.PhoenixdOnchainBackend)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.backend._sweep_db = Path(folder.name) / "sweep.sqlite"
        self.backend._init_sweep_db()
        self.wallet = MagicMock()
        self.chain = MagicMock()
        self.chain.get_height.return_value = 100
        self.backend.deposits = SimpleNamespace(
            _lock=asyncio.Lock(), _sync=MagicMock(), _wallet=self.wallet,
            _blockchain=self.chain, confirmations=3,
            _is_confirmed=BdkOnchainBackend._is_confirmed,
        )
        self.backend.network = sweep.bdk.Network.REGTEST
        self.backend.chain = SimpleNamespace(fee_rate=AsyncMock(return_value=1))
        self.backend._swap_in_address = AsyncMock(return_value="fixture")
        self.backend.sweep_fee_target = 144
        self.backend.min_fee_rate = 1
        self.backend.sweep_threshold = 10_000
        self.backend.sweep_min = 5_000
        self.backend.sweep_max_age = 100
        self.backend._reset_sweep_batch()
        self.backend.last_sweep = None
        self.wallet.list_transactions.return_value = [
            SimpleNamespace(txid="fixture", sent=0,
                            confirmation_time=SimpleNamespace(height=98, timestamp=1000))
        ]
        self.outputs(65, 20_000)
        self.wallet.sign.return_value = True
        self.builder = MagicMock()
        for method in ("add_utxos", "manually_selected_only", "drain_to", "fee_rate", "enable_rbf"):
            getattr(self.builder, method).return_value = self.builder
        self.result = self.builder.finish.return_value
        self.result.transaction_details.fee = 100
        self.result.psbt.extract_tx.return_value.txid.return_value = "sweep"
        for name, value in [('TxBuilder', MagicMock(return_value=self.builder)), ('Address', MagicMock())]:
            replacement = patch.object(sweep.bdk, name, value)
            replacement.start()
            self.addCleanup(replacement.stop)

    def outputs(self, count, value):
        self.wallet.list_unspent.return_value = [
            SimpleNamespace(is_spent=False, txout=SimpleNamespace(value=value),
                            outpoint=SimpleNamespace(txid="fixture", vout=i))
            for i in range(count)
        ]

    async def test_cap_and_selected_value(self):
        self.assertEqual(await self.backend.maybe_sweep(1100), "sweep")
        self.assertEqual(len(self.builder.add_utxos.call_args.args[0]), 64)
        self.assertEqual(self.backend.last_sweep["amount_sat"], 64 * 20_000 - 100)

    async def test_deposit_confirmation_depth(self):
        self.chain.get_height.return_value = 99
        self.assertIsNone(await self.backend.maybe_sweep())
        self.builder.finish.assert_not_called()

    async def test_missing_or_invalid_fee_estimate(self):
        for rate in (None, 0, -1, float("nan"), float("inf")):
            self.backend.chain.fee_rate.return_value = rate
            self.assertIsNone(await self.backend.maybe_sweep())
        self.wallet.sign.assert_not_called()

    async def test_high_rate_leaves_inputs_in_wallet(self):
        self.backend.chain.fee_rate.return_value = 100
        self.assertIsNone(await self.backend.maybe_sweep())
        self.builder.finish.assert_not_called()

    async def test_actual_fee_ceiling_before_signing(self):
        self.outputs(1, 20_000)
        for fee in (None, 0, 1001):
            self.result.transaction_details.fee = fee
            self.assertIsNone(await self.backend.maybe_sweep())
        self.wallet.sign.assert_not_called()
        self.chain.broadcast.assert_not_called()
        self.result.transaction_details.fee = 1000
        self.assertEqual(await self.backend.maybe_sweep(), "sweep")

    async def test_over_budget_reduced_batch_reconsiders_full_batch(self):
        self.outputs(64, 1_380)
        self.backend._batch_limit = 1
        self.result.transaction_details.fee = 110
        self.assertIsNone(await self.backend.maybe_sweep(1100))
        self.assertEqual(len(self.builder.add_utxos.call_args.args[0]), 1)
        self.wallet.sign.assert_not_called()

        self.result.transaction_details.fee = 4_394
        self.assertEqual(await self.backend.maybe_sweep(1101), "sweep")
        self.assertEqual(len(self.builder.add_utxos.call_args.args[0]), 64)

    async def test_builder_rejection_reduces_batch(self):
        self.builder.finish.side_effect = [RuntimeError("build rejected"), self.result]
        with self.assertRaises(RuntimeError):
            await self.backend.maybe_sweep()
        self.assertEqual(await self.backend.maybe_sweep(), "sweep")
        self.assertEqual(self.backend.last_sweep["inputs"], 32)

    async def test_ambiguous_broadcast_waits_for_confirmation(self):
        self.chain.broadcast.side_effect = TimeoutError
        with self.assertRaises(TimeoutError):
            await self.backend.maybe_sweep()
        self.wallet.list_transactions.return_value.append(
            SimpleNamespace(txid="sweep", sent=1000, confirmation_time=None))
        self.assertIsNone(await self.backend.maybe_sweep())
        self.chain.broadcast.assert_called_once()

    async def test_stale_index_and_restart_do_not_broadcast_twice(self):
        self.assertEqual(await self.backend.maybe_sweep(1100), "sweep")
        # A new backend reads the same journal even if the indexer still shows
        # all inputs as available and no outgoing transaction.
        restarted = object.__new__(sweep.PhoenixdOnchainBackend)
        restarted.__dict__.update(self.backend.__dict__)
        self.assertIsNone(await restarted.maybe_sweep(1101))
        self.chain.broadcast.assert_called_once()

    async def test_reorg_reserves_pending_inputs_without_blocking_unrelated_inputs(self):
        self.outputs(2, 20_000)
        reserved, unrelated = self.wallet.list_unspent.return_value
        orphaned = SimpleNamespace(txid="detached-deposit", vout=0)
        pending = MagicMock()
        pending.txid.return_value = "pending-sweep"
        pending.serialize.return_value = b"signed sweep"
        pending.input.return_value = [
            SimpleNamespace(previous_output=outpoint)
            for outpoint in (orphaned, reserved.outpoint)
        ]
        self.backend._remember_sweep(pending, 1100)
        retry_time = 1100 + sweep.SWEEP_REBROADCAST_SECONDS

        other_sweep = self.result.psbt.extract_tx.return_value
        other_sweep.input.return_value = [SimpleNamespace(previous_output=unrelated.outpoint)]
        with patch.object(sweep.bdk, "Transaction", return_value=pending) as decode:
            self.assertEqual(await self.backend.maybe_sweep(retry_time), "sweep")
            self.builder.add_utxos.assert_called_once_with([unrelated.outpoint])
            self.chain.broadcast.assert_called_once_with(other_sweep)

            confirmed = self.wallet.list_transactions.return_value[0].confirmation_time
            self.wallet.list_transactions.return_value.extend([
                SimpleNamespace(txid="sweep", sent=20_000, confirmation_time=confirmed,
                                transaction=other_sweep),
                SimpleNamespace(txid=orphaned.txid, sent=0, confirmation_time=confirmed),
            ])
            self.assertIsNone(await self.backend.maybe_sweep(retry_time + 1))
            decode.assert_called_with(list(b"signed sweep"))
            self.chain.broadcast.assert_called_with(pending)
            self.wallet.sign.assert_called_once()

    async def test_single_rejection_moves_on(self):
        self.backend._batch_limit = 1
        self.chain.broadcast.side_effect = [RuntimeError("policy: tx-size"), None]
        with self.assertRaises(RuntimeError):
            await self.backend.maybe_sweep()
        self.assertEqual(await self.backend.maybe_sweep(), "sweep")
        attempts = self.builder.add_utxos.call_args_list
        self.assertNotEqual(attempts[0].args[0][0], attempts[1].args[0][0])

    async def test_daily_minimum_and_age_still_apply(self):
        self.outputs(1, 5_000)
        self.assertIsNone(await self.backend.maybe_sweep(1099))
        self.assertEqual(await self.backend.maybe_sweep(1100), "sweep")


class DepositMinimums(unittest.TestCase):
    def test_first_sync_loads_credit_rules_before_throttling(self):
        backend = object.__new__(BdkOnchainBackend)
        backend._wallet = MagicMock()
        backend._blockchain = MagicMock()
        backend._blockchain.get_height.return_value = 100
        backend._minimum_history = []
        backend._last_sync = 0.0
        backend.min_sync_interval = 60
        backend.min_amount = 10_000

        with tempfile.TemporaryDirectory() as folder:
            backend._minimum_file = Path(folder) / "minimums.sqlite"
            with patch("cashu.payment.onchain.time.monotonic", return_value=10):
                backend._sync()
                backend._sync()
            backend._wallet.sync.assert_called_once()
            self.assertEqual(backend._minimum_at(100), 1)
            self.assertEqual(backend._minimum_at(101), 10_000)


if __name__ == "__main__":
    unittest.main()
