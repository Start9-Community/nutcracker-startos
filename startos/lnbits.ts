import { chmod } from 'fs/promises'
import { T } from '@start9labs/start-sdk'
import { i18n } from './i18n'
import { sdk } from './sdk'
import { lnbitsHostId, lnbitsKeyFile, lnbitsPort } from './utils'

/** The LNbits wallet a key opens, as `GET /api/v1/wallet` reports it. */
export type LnbitsWallet = { id: string; name: string; balanceSat: number }

/** LNbits keys are 32 hex characters (uuid4().hex). */
export const lnbitsKeyPattern = {
  regex: '^[0-9a-fA-F]{32}$',
  description: 'The 32-character admin key from the LNbits wallet page',
}

/** LNbits' plain-HTTP URL on the service bridge, or null if it is not installed. */
export async function lnbitsEndpoint(
  effects: T.Effects,
): Promise<string | null> {
  const address = await sdk.host
    .getBridgeAddress(effects, {
      packageId: 'lnbits',
      hostId: lnbitsHostId,
      internalPort: lnbitsPort,
      ssl: false,
    })
    .once()
  return address ? `http://${address}` : null
}

/**
 * Opens the wallet with this key, without spending anything. Only the admin
 * key gets the wallet id back, and only the admin key can pay invoices, which
 * every melt does; an invoice key is refused here rather than at the first melt.
 */
export async function checkLnbitsKey(
  endpoint: string,
  key: string,
): Promise<LnbitsWallet> {
  let response: Response
  try {
    response = await fetch(`${endpoint}/api/v1/wallet`, {
      headers: { 'X-Api-Key': key },
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new Error(
      i18n(
        'LNbits did not answer. Make sure LNbits is running, then try again.',
      ),
    )
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error(i18n('LNbits rejected this key.'))
  }
  if (!response.ok) {
    throw new Error(
      i18n(
        'LNbits did not answer. Make sure LNbits is running, then try again.',
      ),
    )
  }
  const wallet = (await response.json().catch(() => ({}))) as {
    id?: unknown
    name?: unknown
    balance?: unknown
  }
  if (typeof wallet.id !== 'string' || !wallet.id) {
    throw new Error(
      i18n(
        "This is the wallet's invoice key. The mint needs the admin key, because every redemption pays an invoice from the wallet.",
      ),
    )
  }
  return {
    id: wallet.id,
    name: typeof wallet.name === 'string' ? wallet.name : '',
    balanceSat:
      typeof wallet.balance === 'number'
        ? Math.floor(wallet.balance / 1000)
        : 0,
  }
}

/** The stored admin key, or '' if there is none. */
export async function readLnbitsKey(): Promise<string> {
  return sdk.volumes.main
    .readFile(lnbitsKeyFile, 'utf-8')
    .then((k) => String(k).trim())
    .catch(() => '')
}

/** Stores the admin key readable by its owner only. */
export async function writeLnbitsKey(key: string): Promise<void> {
  await sdk.volumes.main.writeFile(lnbitsKeyFile, `${key}\n`, { mode: 0o600 })
  // `mode` applies only when the file is created.
  await chmod(sdk.volumes.main.subpath(lnbitsKeyFile), 0o600)
}

/** One result line for an action's result group. */
export const walletResult = (wallet: LnbitsWallet) => [
  {
    type: 'single' as const,
    name: i18n('LNbits Wallet'),
    description: null,
    value: wallet.name || wallet.id,
    masked: false,
    copyable: false,
    qr: false,
    launchable: false,
  },
  {
    type: 'single' as const,
    name: i18n('Wallet Balance'),
    description: null,
    value: `${wallet.balanceSat} sats`,
    masked: false,
    copyable: false,
    qr: false,
    launchable: false,
  },
]
