import { configYaml } from '../fileModels/config.yaml'
import { i18n } from '../i18n'
import {
  checkLnbitsKey,
  lnbitsEndpoint,
  lnbitsKeyPattern,
  walletResult,
  writeLnbitsKey,
} from '../lnbits'
import { sdk } from '../sdk'

const { InputSpec, Value } = sdk

const inputSpec = InputSpec.of({
  admin_key: Value.text({
    name: i18n('Admin Key'),
    description: i18n(
      "The mint's LNbits wallet admin key, after it was reset in LNbits. It must open the same wallet.",
    ),
    warning: null,
    default: null,
    required: true,
    masked: true,
    placeholder: null,
    minLength: 32,
    maxLength: 32,
    patterns: [lnbitsKeyPattern],
    inputmode: 'text',
  }),
})

/** Replaces the key, never the wallet: the wallet backs the issued tokens. */
export const setLnbitsKey = sdk.Action.withInput(
  'set-lnbits-key',

  async ({ effects }) => ({
    name: i18n('LNbits Wallet Key'),
    description: i18n(
      "Replace the mint's LNbits admin key, for example after resetting it in LNbits. Stop Nutcracker first; the new key is used on the next start.",
    ),
    warning: null,
    allowedStatuses: 'only-stopped',
    group: null,
    visibility:
      (await configYaml.read((c) => c.lightning.backend).const(effects)) ===
      'lnbits'
        ? 'enabled'
        : 'hidden',
  }),

  inputSpec,

  async () => ({}),

  async ({ effects, input }) => {
    const lightning = await configYaml.read((c) => c.lightning).once()
    if (lightning?.backend !== 'lnbits' || !lightning.lnbits_wallet_id) {
      throw new Error(i18n('This mint does not use an LNbits wallet.'))
    }
    const endpoint = await lnbitsEndpoint(effects)
    if (!endpoint) {
      throw new Error(
        i18n(
          'LNbits is not installed. Install and start LNbits, then try again.',
        ),
      )
    }
    const key = input.admin_key.trim()
    const wallet = await checkLnbitsKey(endpoint, key)
    if (wallet.id !== lightning.lnbits_wallet_id) {
      throw new Error(
        i18n(
          'This key opens a different LNbits wallet. The mint must keep the wallet that backs its tokens.',
        ),
      )
    }
    await writeLnbitsKey(key)
    return {
      version: '1',
      title: i18n('LNbits key replaced'),
      message: null,
      result: { type: 'group', value: walletResult(wallet) },
    }
  },
)
