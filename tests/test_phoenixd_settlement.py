"""Private regression checks. All records and the wallet transport are synthetic."""
import asyncio
import sqlite3
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
from cashu.core.base import Amount, Method, MintQuote, MintQuoteState, Unit
from cashu.lightning.base import PaymentResult
from cashu.lightning.phoenixd import PhoenixdWallet
from cashu.mint.ledger import Ledger

KEY = "11" * 32


class Settlement(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.record = dict(paymentHash=KEY, isPaid=True, receivedSat=100,
                           requestedSat=100, spendableMsat=100_000, completedAt=100_000)
        self.calls = []
        self.info = {"supportsSpendableReceipts": True}
        def reply(req):
            self.calls.append(req.url.path)
            if req.url.path == "/getinfo":
                return httpx.Response(200, json=self.info)
            if req.url.path == "/payments/incoming/" + KEY:
                return httpx.Response(200, json=self.record)
            if req.url.path == "/createinvoice":
                return httpx.Response(200, json=dict(paymentHash=KEY, serialized="stub"))
            if req.url.path == "/payinvoice":
                return httpx.Response(200, json=dict(paymentPreimage="ab"*32, routingFeeSat=1))
            self.fail("unexpected wallet request")
        self.backend = object.__new__(PhoenixdWallet)
        self.backend._receipt_check_lock = asyncio.Lock()
        self.backend._receipt_check_until = 0.0
        self.backend.endpoint = "http://fixture.invalid"
        self.backend.client = httpx.AsyncClient(transport=httpx.MockTransport(reply))
        self.addAsyncCleanup(self.backend.client.aclose)

    async def test_receipt_coverage(self):
        for spendable, expected in [(100_000, True), (110_000, True), (99_999, False),
                                    (0, False), (False, False), ("100000", False), (None, False)]:
            with self.subTest(spendable=spendable):
                self.record["spendableMsat"] = spendable
                status = await self.backend.get_invoice_status(KEY)
                self.assertEqual(status.settled, expected)
                if expected:
                    self.assertEqual(status.amount_paid, Amount(Unit.sat, 100))

    async def test_ambiguous_records(self):
        for field, value in [("isPaid", False), ("paymentHash", "22"*32),
                             ("receivedSat", 99), ("requestedSat", 0), ("completedAt", None)]:
            with self.subTest(field=field), patch.dict(self.record, {field: value}):
                self.assertTrue((await self.backend.get_invoice_status(KEY)).pending)

    async def test_stock_wallet_declines_new_invoice_before_returning_it(self):
        from cashu.core.errors import LightningError
        self.info.clear()
        with self.assertRaisesRegex(LightningError, "spendable receipts"):
            await self.backend.create_invoice(Amount(Unit.sat, 100))
        self.assertEqual(self.calls, ["/getinfo"])

    async def test_compatible_wallet_returns_new_invoice(self):
        self.record.update(isPaid=False, receivedSat=0, spendableMsat=0, completedAt=None)
        self.assertTrue((await self.backend.create_invoice(Amount(Unit.sat, 100))).ok)

    async def test_discovery_keeps_redemption_and_onchain_available(self):
        from cashu.core.models import MintMethodSetting
        from cashu.mint.features import LedgerFeatures
        def state():
            return SimpleNamespace(mint_info=SimpleNamespace(nuts={
                4: {"methods": [MintMethodSetting(method=m, unit="sat") for m in ("bolt11", "onchain")], "disabled": False},
                5: {"methods": ["bolt11"], "disabled": False},
            }), backends={Method.bolt11: {Unit.sat: self.backend}})
        self.info.clear()
        info = await LedgerFeatures.advertised_mint_info(state())
        self.assertEqual([m.method for m in info.nuts[4]["methods"]], ["onchain"])
        self.assertFalse(info.nuts[4]["disabled"])
        self.assertEqual(info.nuts[5]["methods"], ["bolt11"])
        lightning_only = state()
        lightning_only.mint_info.nuts[4]["methods"].pop()
        self.assertTrue((await LedgerFeatures.advertised_mint_info(lightning_only)).nuts[4]["disabled"])
        self.assertEqual(self.calls.count("/getinfo"), 1)
        self.info["supportsSpendableReceipts"] = True
        self.backend._receipt_check_until = 0
        info = await LedgerFeatures.advertised_mint_info(state())
        self.assertEqual([m.method for m in info.nuts[4]["methods"]], ["bolt11", "onchain"])

    async def test_landing_page_matches_advertised_methods(self):
        with patch.dict("sys.modules", {"cashu.mint.startup": SimpleNamespace(ledger=None)}):
            from cashu.mint import router

        for mint_methods, melt_methods in [([], ["bolt11"]), (["onchain"], ["bolt11"]),
                                           (["bolt11"], ["bolt11"]), ([], [])]:
            with self.subTest(mint_methods=mint_methods, melt_methods=melt_methods):
                info = SimpleNamespace(
                    name=None, description=None, description_long=None, motd=None,
                    pubkey=None, version=None, contact=None, icon_url=None,
                    nuts={
                        4: {"methods": [SimpleNamespace(method=m) for m in mint_methods],
                            "disabled": not mint_methods},
                        5: {"methods": [SimpleNamespace(method=m) for m in melt_methods],
                            "disabled": not melt_methods},
                    },
                )
                ledger = SimpleNamespace(
                    advertised_mint_info=AsyncMock(return_value=info), keysets={},
                )
                with patch.object(router, "ledger", ledger), patch.object(
                    router.templates, "TemplateResponse", side_effect=lambda name, context: context
                ):
                    context = await router.index(SimpleNamespace(base_url="http://fixture.invalid/"))
                self.assertEqual(context["mint_methods"], [m.upper() for m in mint_methods])
                self.assertEqual(context["melt_methods"], [m.upper() for m in melt_methods])
                self.assertEqual(context["mint_disabled"], not mint_methods)
                self.assertEqual(context["melt_disabled"], not melt_methods)

    async def test_fee_floor_and_operator_reserve(self):
        for msat, percent, sats in [(1000,0,100), (25_000_000,0,104),
                                     (100_000_001,0,405), (100_000_000,1.5,1500)]:
            invoice=SimpleNamespace(amount_msat=msat,payment_hash=KEY)
            config=SimpleNamespace(lightning_fee_percent=percent, lightning_reserve_fee_min=100000)
            with self.subTest(msat=msat, percent=percent), patch("cashu.lightning.phoenixd.bolt11lib.decode",return_value=invoice), patch("cashu.lightning.phoenixd.settings",config):
                q=await self.backend.get_payment_quote(SimpleNamespace(request="fixture"))
                self.assertEqual(q.fee.amount,sats)

    async def test_outgoing_floor_checked_before_transport(self):
        invoice = SimpleNamespace(amount_msat=100_000_000,payment_hash=KEY)
        quote = SimpleNamespace(request="fixture",amount=100000)
        with patch("cashu.lightning.phoenixd.bolt11lib.decode", return_value=invoice):
            self.assertEqual((await self.backend.pay_invoice(quote, 100000)).result, PaymentResult.FAILED)
            self.assertFalse(self.calls)
            self.assertTrue((await self.backend.pay_invoice(quote, 404000)).settled)

    async def test_stale_reserve_rejected_before_locking_user_inputs(self):
        from cashu.core.errors import TransactionError
        quote=SimpleNamespace(request="test", unit="sat", method="bolt11", amount=100000,
                              paid=False, pending=False, fee_reserve=100)
        ledger=SimpleNamespace(disable_melt=False, get_melt_quote=AsyncMock(return_value=quote),
            _verify_and_get_unit_method=lambda *args:(Unit.sat,Method.bolt11),
            _get_backend=lambda *args:self.backend, _get_internal_mint_quote=AsyncMock(return_value=None))
        with self.assertRaisesRegex(TransactionError, "new Lightning fee quote"):
            await Ledger._prepare_melt(ledger, proofs=[], quote="q")

    async def test_persisted_paid_quotes_and_internal_settlement(self):
        q=MintQuote(quote="q", method="bolt11", unit="sat", request="invoice",
                    checking_id=KEY, amount=100, paid_time=500, state=MintQuoteState.paid,
                    amount_paid=100, amount_issued=0)
        conn=sqlite3.connect(":memory:")
        self.addCleanup(conn.close)
        conn.execute("CREATE TABLE melt_quotes (request TEXT, checking_id TEXT, method TEXT, unit TEXT, amount INTEGER, state TEXT, paid_time INTEGER, fee_reserve INTEGER, fee_paid INTEGER, proof TEXT)")
        async def fetch(sql, values):
            return conn.execute(sql, values).fetchone()
        db=SimpleNamespace(fetchone=fetch, table_with_schema=lambda x:x, to_timestamp=str,
                           timestamp_from_seconds=str)
        ledger=SimpleNamespace(crud=SimpleNamespace(get_mint_quote=AsyncMock(return_value=q)),
            db=db, _verify_and_get_unit_method=lambda *args:(Unit.sat, Method.bolt11),
            _get_backend=lambda *args:self.backend)
        self.assertTrue((await Ledger.get_mint_quote(ledger, "q")).paid)
        self.record["spendableMsat"]=0
        self.assertTrue((await Ledger.get_mint_quote(ledger, "q")).unpaid)
        conn.execute("INSERT INTO melt_quotes VALUES (?,?,?,?,?,?,?,?,?,?)",
                     ("invoice",KEY,"bolt11","sat",100,"PAID",500,0,0,None))
        self.calls.clear()
        self.assertTrue((await Ledger.get_mint_quote(ledger, "q")).paid)
        self.assertFalse(self.calls)

if __name__ == "__main__":
    unittest.main(verbosity=2)
