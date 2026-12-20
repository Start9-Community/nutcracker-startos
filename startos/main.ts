import { readFile } from 'fs/promises'
import type { manifest as phoenixdManifest } from 'phoenixd-startos/startos/manifest'
import { configYaml } from './fileModels/config.yaml'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { readLnbitsKey } from './lnbits'
import {
  buildMintEnvironment,
  DEPOSIT_MNEMONIC_FILE,
  LightningConnection,
  MINT_PORT,
  ONCHAIN_DIR,
  OnchainConnection,
} from './mintEnvironment'
import { sdk } from './sdk'
import {
  adminUiDir,
  adminUiPort,
  adminUiUser,
  fulcrumElectrumPort,
  fulcrumHostId,
  lnbitsHostId,
  lnbitsPort,
  mintDatabaseDir,
  mintSeedFile,
  phoenixdHostId,
  phoenixdMountpoint,
  phoenixdPort,
} from './utils'

/**
 * Writes the deposit wallet's recovery phrase the first time onchain runs.
 * O_EXCL makes an existing file (a restored one included) a hard stop rather
 * than something to overwrite: a fresh phrase would strand every deposit.
 */
const createDepositMnemonic = `
import os, bdkpython as bdk
path = ${JSON.stringify(DEPOSIT_MNEMONIC_FILE)}
os.makedirs(${JSON.stringify(ONCHAIN_DIR)}, mode=0o700, exist_ok=True)
if not os.path.exists(path):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as fh:
        fh.write(bdk.Mnemonic(bdk.WordCount.WORDS12).as_string() + "\\n")
    print("created deposit wallet recovery phrase")
`

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting Nutcracker'))

  const config = await configYaml.read().const(effects)
  const adminPasswordHash = await storeJson
    .read((s) => s.adminPasswordHash)
    .const(effects)
  const seed = await sdk.volumes.main
    .readFile(mintSeedFile, 'utf-8')
    .catch(() => '')

  // Chosen once, before the first start; the critical task enforces it.
  const backend = config?.lightning.backend
  if (!backend) {
    throw new Error(
      i18n(
        'Choose the Lightning backend in Lightning Backend before starting the mint.',
      ),
    )
  }

  // A bridge address changes only when its package is installed, uninstalled
  // or rebound, so `.const()` restarts the mint exactly then.
  let lnbitsUrl = ''
  let phoenixdUrl = ''
  if (backend === 'lnbits') {
    const lnbitsAddress = await sdk.host
      .getBridgeAddress(effects, {
        packageId: 'lnbits',
        hostId: lnbitsHostId,
        internalPort: lnbitsPort,
        ssl: false,
      })
      .const()
    if (!lnbitsAddress) {
      throw new Error(
        i18n(
          'LNbits is not reachable on the internal network. Make sure LNbits is installed and running.',
        ),
      )
    }
    lnbitsUrl = `http://${lnbitsAddress}`
  } else {
    const phoenixdAddress = await sdk.host
      .getBridgeAddress(effects, {
        packageId: 'phoenixd',
        hostId: phoenixdHostId,
        internalPort: phoenixdPort,
        ssl: false,
      })
      .const()
    if (!phoenixdAddress) {
      throw new Error(
        i18n(
          'phoenixd is not reachable on the internal network. Make sure phoenixd is installed and running.',
        ),
      )
    }
    phoenixdUrl = `http://${phoenixdAddress}`
  }

  // Onchain pays out through phoenixd, so it never runs with LNbits.
  let onchain: OnchainConnection = null
  if (backend === 'phoenixd' && config?.onchain.enabled) {
    const electrumAddress = await sdk.host
      .getBridgeAddress(effects, {
        packageId: 'fulcrum',
        hostId: fulcrumHostId,
        internalPort: fulcrumElectrumPort,
        ssl: false,
      })
      .const()
    if (!electrumAddress) {
      throw new Error(
        i18n(
          'Onchain is switched on, but Fulcrum is not reachable on the internal network. Install and start Fulcrum, or switch onchain off in Onchain Settings.',
        ),
      )
    }
    onchain = { electrumUrl: `tcp://${electrumAddress}` }
  }

  const dataVolume = sdk.Mounts.of().mountVolume({
    volume: sdk.volumes.main,
    subpath: null,
    mountpoint: '/data',
    readonly: false,
  })

  // phoenixd's password export is mounted only for phoenixd; LNbits needs no
  // mount, only the one wallet key stored on this package's own volume.
  const subcontainer = sdk.SubContainer.of(
    effects,
    { imageId: 'main' },
    backend === 'phoenixd'
      ? dataVolume.mountDependency<typeof phoenixdManifest>({
          dependencyId: 'phoenixd',
          volumeId: 'public',
          subpath: 'full',
          mountpoint: phoenixdMountpoint,
          readonly: true,
        })
      : dataVolume,
    'nutcracker-sub',
  )

  let lightning: LightningConnection
  if (backend === 'lnbits') {
    const key = await readLnbitsKey()
    if (!key) {
      throw new Error(
        i18n(
          "The LNbits wallet's admin key is missing. Enter it with LNbits Wallet Key.",
        ),
      )
    }
    lightning = { backend, url: lnbitsUrl, key }
  } else {
    lightning = {
      backend,
      url: phoenixdUrl,
      password: await readPhoenixdHttpPassword(await subcontainer.rootfs),
    }
  }

  const env = buildMintEnvironment(config, String(seed), lightning, onchain)

  const daemons = sdk.Daemons.of(effects).addOneshot('deposit-wallet', () =>
    onchain
      ? {
          subcontainer: sdk.SubContainer.of(
            effects,
            { imageId: 'main' },
            dataVolume,
            'deposit-wallet-sub',
          ),
          exec: { command: ['python', '-c', createDepositMnemonic] },
          requires: [],
        }
      : null,
  )

  const withMint = daemons.addDaemon('primary', {
    subcontainer,
    exec: { command: ['poetry', 'run', 'mint'], env },
    ready: {
      display: i18n('Cashu Mint'),
      fn: () =>
        sdk.healthCheck.checkPortListening(effects, MINT_PORT, {
          successMessage: i18n('The mint is responsive'),
          errorMessage: i18n('The mint is not ready'),
        }),
    },
    requires: onchain ? ['deposit-wallet'] : [],
  })

  const withDeposits = withMint.addHealthCheck('lightning-deposits', {
    ready: {
      display: i18n('Lightning deposits'),
      trigger: sdk.trigger.cooldownTrigger(15_000),
      fn: async () => {
        if (config?.advanced.peg_out_only) {
          return {
            result: 'disabled',
            message: i18n('Paused by Redemptions Only.'),
          }
        }
        try {
          const response = await fetch(
            `http://127.0.0.1:${MINT_PORT}/v1/info`,
            {
              signal: AbortSignal.timeout(5000),
            },
          )
          if (!response.ok) throw new Error('Mint info unavailable')
          const methods = (await response.json()).nuts['4'].methods
          if (
            methods.some(
              (m: { method: string; unit: string }) =>
                m.method === 'bolt11' && m.unit === 'sat',
            )
          ) {
            return {
              result: 'success',
              message: i18n('Ready to accept Lightning deposits.'),
            }
          }
          return {
            result: 'disabled',
            message:
              backend === 'phoenixd'
                ? i18n('Paused until phoenixd can verify spendable receipts.')
                : i18n(
                    'The mint is not offering Lightning deposits. Check its log.',
                  ),
          }
        } catch {
          return {
            result: 'loading',
            message: i18n(
              'Waiting for the mint to report its deposit methods.',
            ),
          }
        }
      },
    },
    requires: ['primary'],
  })

  // Skipped until Set Admin Password has run; the task says so.
  const statsMount = {
    volume: sdk.volumes.stats,
    subpath: null,
    mountpoint: '/stats',
  } as const
  const withStats = withDeposits.addDaemon('stats', () =>
    adminPasswordHash
      ? {
          subcontainer: sdk.SubContainer.of(
            effects,
            { imageId: 'main' },
            sdk.Mounts.of()
              // SQLite may create WAL sidecars even on a read-only connection.
              .mountVolume({
                volume: sdk.volumes.main,
                subpath: mintDatabaseDir,
                mountpoint: '/ledger',
                readonly: false,
              })
              .mountVolume({ ...statsMount, readonly: false }),
            'stats-sub',
          ),
          exec: { command: ['python', '/opt/nutcracker/export_stats.py'] },
          ready: {
            display: i18n('Dashboard statistics'),
            fn: async () => {
              const timestamp = await sdk.volumes.stats
                .readFile('summary.json', 'utf-8')
                .then((data) => JSON.parse(String(data)).timestamp)
                .catch(() => 0)
              const age = Date.now() / 1000 - timestamp
              return age >= 0 && age <= 65
                ? {
                    result: 'success',
                    message: i18n('Dashboard statistics are current'),
                  }
                : {
                    result: 'failure',
                    message: i18n('Waiting for current mint statistics'),
                  }
            },
          },
          requires: ['primary'],
        }
      : null,
  )
  return withStats.addDaemon('admin-ui', () =>
    adminPasswordHash
      ? {
          subcontainer: sdk.SubContainer.of(
            effects,
            { imageId: 'main' },
            sdk.Mounts.of().mountVolume({ ...statsMount, readonly: true }),
            'admin-ui-sub',
          ),
          exec: {
            command: ['node', `${adminUiDir}/server.js`],
            user: 'nobody',
            env: {
              PORT: String(adminUiPort),
              HOST: '0.0.0.0',
              MINT_URL: `http://127.0.0.1:${MINT_PORT}`,
              ADMIN_USER: adminUiUser,
              ADMIN_PASS_HASH: adminPasswordHash,
            },
          },
          ready: {
            display: i18n('Admin Dashboard'),
            fn: () =>
              sdk.healthCheck.checkWebUrl(
                effects,
                `http://127.0.0.1:${adminUiPort}/health`,
                {
                  successMessage: i18n('The admin dashboard is ready'),
                  errorMessage: i18n('The admin dashboard is not responding'),
                },
              ),
          },
          requires: ['primary'],
        }
      : null,
  )
})

async function readPhoenixdHttpPassword(rootfs: string): Promise<string> {
  const password = await readFile(
    `${rootfs}${phoenixdMountpoint}/http-password`,
    'utf-8',
  )
    .then((p) => p.trim())
    .catch(() => '')
  if (!password) {
    throw new Error(
      i18n(
        "phoenixd's http-password could not be read. Start phoenixd once so it writes its config, then start Nutcracker again.",
      ),
    )
  }
  return password
}
