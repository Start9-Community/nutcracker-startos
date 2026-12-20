# Nutcracker

> [!IMPORTANT]
> **Choose the Lightning backend before the first start, once and for good.** Nutcracker settles Lightning through phoenixd or through one wallet in your LNbits. With phoenixd, Lightning deposits are paused on stock phoenixd and onchain deposits issue new eCash. With LNbits, Lightning deposits work and onchain is unavailable. Fund the backend before serving withdrawals.

> [!WARNING]
> **You are holding other people's money.** A Cashu mint issues bearer tokens against bitcoin you custody. Losing the mint seed prevents redemption; losing the database removes its record of spent tokens and makes further operation unsafe. Back up early, back up after real activity, and confirm at least once that a backup restores.

## Documentation

- [Nutshell README](https://github.com/cashubtc/nutshell/blob/main/README.md) — the upstream mint, including what each setting does
- [Cashu documentation](https://docs.cashu.space) — how Cashu works
- [Cashu NUTs](https://github.com/cashubtc/nuts) — the protocol specifications the settings refer to, NUT-30 onchain among them

## What you get on StartOS

- A Cashu mint wired to your own phoenixd node, or to one wallet in your LNbits (and through it your Lightning node). phoenixd needs no credentials; LNbits needs that one wallet's admin key, and the mint can reach nothing else in LNbits.
- With phoenixd, optional onchain deposits and withdrawals, reading the chain from your own Fulcrum server.
- An address you hand to Cashu wallets. Your server manages every form of it, so the mint is reachable on your LAN, over Tor, or on a domain, as you choose.
- A read-only admin dashboard showing the mint's balances, quotes, keysets and health.
- The mint's seed, its database and the onchain deposit wallet backed up together, so a single restore brings the whole mint back.

## Getting set up

Nutcracker starts with onchain switched off. Do these in order:

1. **Prepare the Lightning backend.**
   - *phoenixd*: install and start phoenixd, and fund its channel. Lightning deposits stay paused on stock phoenixd; Lightning redemptions work.
   - *LNbits*: in LNbits, create a new wallet for the mint alone (for example "mint") and open its API info to find the **admin key**. Fund it only through the mint. Anything else paid from or into this wallet changes the bitcoin behind your users' eCash.
2. **Run *Lightning Backend*** (Nutcracker asks for it before the first start). Pick phoenixd, or pick LNbits wallet and paste the admin key. Nutcracker checks the key with LNbits and shows the wallet's name and balance. An invoice key is refused, because the mint pays invoices from the wallet whenever someone redeems. **This choice cannot be changed later.**
3. **Start Nutcracker.** It creates its own mint seed on first install. The **Lightning deposits** health check shows whether the mint accepts Lightning deposits: open with LNbits, paused with stock phoenixd.
4. **Run *Mint Info*.** Give the mint a name and a description. Wallets show this to people before they trust the mint with money. Add the contact and policy links you want published, and do this before you share the address.
5. **Run *Advanced Settings* if you want limits on Lightning deposits and withdrawals.** These start unlimited. The balance setting only controls acceptance of new Lightning invoices; it does not cap issuance from existing quotes or onchain deposits. LNbits' own wallet limits apply to every wallet on the instance, not to the mint's alone, so set the mint's limits here.
6. **With phoenixd, switch on onchain to accept deposits.** Install Fulcrum and let it finish syncing, then run *Onchain Settings* and turn on *Onchain Deposits and Withdrawals*. Nutcracker creates the deposit wallet the next time it starts. Use a wallet that supports the onchain method.
7. **Run *Set Admin Password*** to open the admin dashboard. Save the password it shows; only a hash of it is kept.
8. **Take a backup.** Verify a restore in isolation, without accepting payments or redemptions. Never serve the same mint from two instances.

Nutcracker restarts after each of these, and the change takes effect then.

Mints installed before this choice existed are already on phoenixd and stay there.

## Using Nutcracker

### Connecting a wallet

Copy an address from the **Cashu Mint API** interface and add it as a mint in any Cashu wallet, such as [cashu.me](https://cashu.me) or a mobile wallet that supports adding a custom mint.

Test a small deposit and withdrawal before anyone else uses the mint. That round trip is the only proof that payments settle end to end. A green health check only means the mint is answering.

### Onchain deposits and withdrawals

Onchain is available with the phoenixd backend only. With onchain switched on, a wallet that supports Cashu's onchain method can ask for a deposit address, or pay out to a bitcoin address.

- **Deposits** go to a fresh address in Nutcracker's own deposit wallet. Once a deposit has the confirmations set in *Onchain Settings* (3 by default), the wallet can mint eCash for it. Send at least the *Smallest Onchain Amount* (10,000 sats by default) in each output. A smaller newly confirmed output earns no eCash, even if you send more to the same address later. A new minimum takes effect no earlier than the block after Nutcracker first syncs with that setting. Each confirmed output uses the minimum for its block height.
- **Withdrawals** are paid by phoenixd straight from its channel. The wallet picks a fee option; Nutcracker charges the mining fee phoenixd actually paid, up to that option's reserve, and returns the rest as change. Payments to this mint's own deposit addresses also settle onchain. If a send response is lost, the payout stays pending until it can be reconciled; a confirmed payout waits for its fee record before returning change.
- **Sweeps** move confirmed deposits from the deposit wallet into phoenixd. A sweep runs when economical confirmed outputs reach the *Sweep Threshold* (500,000 sats by default), or once a day when they reach the *Minimum Daily Sweep* (50,000 sats by default). The mint pays the mining fee. Each sweep takes up to 64 inputs and normally waits for confirmation before sending another batch. If there is no fee estimate, or the fee would exceed 5% of the selected value, the coins wait in the deposit wallet.

The deposit wallet is a hot wallet on this server. Its recovery phrase is stored with the mint and included in every backup.

### The admin dashboard

Open the **Admin Dashboard** interface and sign in with the password from *Set Admin Password*; the username is filled in. A session lasts up to eight hours in that browser tab, and you can sign out at any time.

- **Overview** shows the outstanding eCash per unit and the mint and melt quotes from the last 24 hours.
- **Health** shows whether the mint is reachable and how long ago the figures were refreshed.
- The dashboard menu opens **Monitoring** (the server's load), **Keysets**, and **Sign out**.

Figures refresh about every 30 seconds. When they fall behind, the dashboard hides them until fresh ones arrive, so a zero on screen is a current reading. The dashboard only reads: mint settings are changed through the actions below.

### Actions

- **Mint Info**: the name, descriptions, message of the day, contact details and policy links wallets display for your mint.
- **Lightning Backend**: the one-time choice of phoenixd or an LNbits wallet. Greyed out once saved.
- **LNbits Wallet Key** (LNbits only): enter the admin key again after resetting it in LNbits. Stop Nutcracker first. The key must open the same wallet; Nutcracker refuses a key for any other wallet.
- **Lightning Fees**: how much of each outgoing Lightning payment is held back for routing. Both settings are a reserve, and what isn't needed comes back to the user as change. Every withdrawal also reserves at least the backend's own routing ceiling, so a lower setting has no effect: with phoenixd 4 sats plus 0.4% rounded up, with LNbits its fee reserve (1% or 2 sats by default, as set in LNbits). A high reserve makes withdrawing look expensive.
- **Onchain Settings** (phoenixd only): onchain deposits and withdrawals on or off, the smallest onchain amount, confirmation counts, and the sweep rules.
- **Advanced Settings**: log level, the fee you charge on inputs, Lightning deposit and withdrawal limits, a balance limit for new Lightning invoices, a withdrawals-only switch, and API rate limiting.

  > **The balance limit is not a cap on funds or outstanding eCash.** Already accepted Lightning quotes and reusable onchain addresses can issue beyond it. Do not rely on it to bound your custody exposure.

  > **A limit of 0 means unlimited.** Leave a limit at 0 to have none.
  >
  > **Redemptions Only** stops the mint issuing new eCash while leaving what is already out there redeemable. It also blocks issuance against existing onchain deposit addresses, including batch issuance. Bitcoin can still be sent to those addresses; stop advertising deposits and reconcile paid deposits before winding down. Let people cash out, and only then shut it off.
- **Set Admin Password**: creates a new password for the admin dashboard and shows it once. Nutcracker restarts to apply it, so the mint is unavailable for a few seconds.
- **Mint Status**: confirms the mint seed and the deposit wallet's recovery phrase are on disk (without showing either), and shows the Lightning backend (with LNbits, the wallet's name and balance), whether onchain is on, the deposit wallet's confirmed balance, the listener and the database. Run it first if something looks wrong; it works whether or not the service is running.

## Restoring from a backup

Restoring brings back the whole mint: seed, database, deposit wallet, your settings and, with LNbits, the backend choice and the wallet's admin key. Nothing needs re-entering. phoenixd, LNbits and Fulcrum are found again automatically. The LNbits wallet's balance lives in LNbits and its own backup: restore LNbits to a point no older than the mint's backup.

A stale backup forgets which tokens were spent afterward. Those tokens can become spendable again, while tokens issued afterward may still be accepted. Reopening that mint can lose the bitcoin backing your users' eCash. Keep a stale restore offline until the later activity has been reconciled; never run the original mint and its restore at the same time. Take a fresh backup after real activity.

## Limitations

- **The Lightning backend is phoenixd or one LNbits wallet, chosen once.** Core Lightning and LND are reachable through LNbits. A mint cannot move to another backend.
- **With LNbits, there is no onchain**, and wallets learn that a Lightning deposit is paid by asking the mint again rather than through a live notification. LNbits' own settings, such as its rate limit or a service fee, apply to the mint's wallet.
- **The LNbits wallet must belong to the mint alone.** Spending from it, or reusing it for anything else, takes bitcoin out from under your users' eCash.

### Lightning deposits are paused with stock phoenixd

This applies to the phoenixd backend only. Nutcracker issues eCash for a Lightning deposit only once phoenixd reports how much of that payment it can spend. Stock phoenixd 0.9.2 does not report it, so Nutcracker declines new Lightning deposits and wallets stop offering them. Redemptions keep working, and so do onchain deposits if you switch them on. The **Lightning deposits** health check shows whether Lightning deposits are open.

A Lightning deposit that was paid but not yet issued, or an invoice issued before the pause and paid during it, stays unpaid in the wallet until phoenixd can report its spendable amount. Nutcracker has no action that releases it.
