import { selectLightningBackend } from '../actions/selectLightningBackend'
import { setLnbitsKey } from '../actions/setLnbitsKey'
import { configYaml } from '../fileModels/config.yaml'
import { i18n } from '../i18n'
import { readLnbitsKey } from '../lnbits'
import { sdk } from '../sdk'
import { mintDatabaseFile } from '../utils'

/**
 * A mint that already has a ledger but no recorded backend predates the
 * choice, and phoenixd was the only backend then: lock it to phoenixd. This
 * runs on every init kind, because restore replays init as `install` and an
 * older backup carries no choice. A fresh install has no ledger until its first
 * start, which the critical task below holds back until a backend is chosen.
 */
export const lightningBackend = sdk.setupOnInit(async (effects) => {
  let backend = await configYaml.read((c) => c.lightning.backend).once()
  if (!backend) {
    const hasLedger = await sdk.volumes.main
      .readFile(mintDatabaseFile.replace(/^\/data\//, ''))
      .then(() => true)
      .catch(() => false)
    if (hasLedger) {
      backend = 'phoenixd'
      await configYaml.merge(effects, {
        lightning: { backend, lnbits_wallet_id: '' },
      })
    }
  }

  if (!backend) {
    await sdk.action.createOwnTask(
      effects,
      selectLightningBackend,
      'critical',
      {
        reason: i18n(
          'Choose the Lightning backend before the mint first starts.',
        ),
      },
    )
  } else if (backend === 'lnbits' && !(await readLnbitsKey())) {
    await sdk.action.createOwnTask(effects, setLnbitsKey, 'critical', {
      reason: i18n("Enter the LNbits wallet's admin key."),
    })
  }
})
