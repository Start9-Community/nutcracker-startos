"""Run against the patched Nutcracker runtime. Uses only in-memory wallet fixtures."""
import asyncio
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from cashu.payment import onchain_phoenixd as sweep


class SweepPolicy(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.backend = object.__new__(sweep.PhoenixdOnchainBackend)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.backend._sweep_db = Path(folder.name) / "sweep.sqlite"
        with closing(sqlite3.connect(self.backend._sweep_db)) as db, db:
            db.execute("CREATE TABLE pending (id INTEGER PRIMARY KEY, txid TEXT, raw BLOB, attempted INTEGER)")
        self.wallet = MagicMock()
        self.chain = MagicMock()
        self.chain.get_height.return_value = 100
        self.backend.deposits = SimpleNamespace(
            _lock=asyncio.Lock(), _sync=MagicMock(), _wallet=self.wallet,
            _blockchain=self.chain, confirmations=3,
        )
        self.backend.network = sweep.bdk.Network.REGTEST
        self.backend.chain = SimpleNamespace(fee_rate=AsyncMock(return_value=1))
        self.backend._swap_in_address = AsyncMock(return_value="fixture")
        self.backend.sweep_fee_target = 144
        self.backend.min_fee_rate = 1
        self.backend.sweep_threshold = 10_000
        self.backend.sweep_min = 5_000
        self.backend.sweep_max_age = 100
        self.backend._batch_limit = sweep.SWEEP_MAX_INPUTS
        self.backend._batch_offset = 0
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


if __name__ == "__main__":
    unittest.main()
