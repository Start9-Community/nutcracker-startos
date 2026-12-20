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

const { InputSpec, Value, Variants } = sdk

const inputSpec = InputSpec.of({
  backend: Value.union({
    name: i18n('Lightning Backend'),
    description: i18n(
      'The wallet that holds the bitcoin behind this mint. It cannot be changed later.',
    ),
    warning: null,
    default: 'phoenixd',
    variants: Variants.of({
      phoenixd: {
        name: 'phoenixd',
        spec: InputSpec.of({}),
      },
      lnbits: {
        name: i18n('LNbits wallet'),
        spec: InputSpec.of({
          admin_key: Value.text({
            name: i18n('Admin Key'),
            description: i18n(
              'The admin key of one LNbits wallet used only by this mint. The mint can spend that wallet and nothing else in LNbits.',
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
        }),
      },
    }),
  }),
})

export const selectLightningBackend = sdk.Action.withInput(
  'select-lightning-backend',

  async ({ effects }) => {
    const backend = await configYaml
      .read((c) => c.lightning.backend)
      .const(effects)
    return {
      name: i18n('Lightning Backend'),
      description: i18n(
        'Choose once whether the mint settles Lightning through phoenixd or through one LNbits wallet.',
      ),
      warning: i18n(
        'This choice is permanent. Every token this mint issues is backed by that wallet, so it cannot be switched once the mint is set up.',
      ),
      allowedStatuses: 'only-stopped',
      group: null,
      visibility: backend
        ? {
            disabled: i18n(
              'The Lightning backend is already chosen and cannot be changed.',
            ),
          }
        : 'enabled',
    }
  },

  inputSpec,

  async () => ({}),

  async ({ effects, input }) => {
    if (await configYaml.read((c) => c.lightning.backend).once()) {
      throw new Error(
        i18n('The Lightning backend is already chosen and cannot be changed.'),
      )
    }

    if (input.backend.selection === 'phoenixd') {
      await configYaml.merge(effects, {
        lightning: { backend: 'phoenixd', lnbits_wallet_id: '' },
      })
      return null
    }

    const endpoint = await lnbitsEndpoint(effects)
    if (!endpoint) {
      throw new Error(
        i18n(
          'LNbits is not installed. Install and start LNbits, then try again.',
        ),
      )
    }
    const key = input.backend.value.admin_key.trim()
    const wallet = await checkLnbitsKey(endpoint, key)
    // Key first: a locked LNbits choice without its key would not start.
    await writeLnbitsKey(key)
    await configYaml.merge(effects, {
      lightning: { backend: 'lnbits', lnbits_wallet_id: wallet.id },
      // Onchain pays out through phoenixd only.
      onchain: { enabled: false },
    })
    return {
      version: '1',
      title: i18n('LNbits wallet connected'),
      message: i18n(
        'The mint now settles Lightning through this wallet. Keep it for the mint alone.',
      ),
      result: { type: 'group', value: walletResult(wallet) },
    }
  },
)
