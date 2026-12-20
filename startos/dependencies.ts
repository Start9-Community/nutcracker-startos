import { configYaml } from './fileModels/config.yaml'
import {
  depFulcrumDescription,
  depLnbitsDescription,
  depPhoenixdDescription,
} from './manifest/i18n'
import { sdk } from './sdk'

// Only the Lightning backend chosen in Lightning Backend is required. Until
// that choice is made, a critical task keeps the mint from starting.
export const dependencies = sdk.Dependencies.of()
  .addDependency(
    sdk.Dependency.optional('phoenixd', {
      description: depPhoenixdDescription,
      metadata: {
        title: 'phoenixd',
        icon: 'https://raw.githubusercontent.com/Start9-Community/phoenixd-startos/refs/heads/master/icon.svg',
      },
      versionRange: '>=0.9.2:4',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        (await configYaml.read((c) => c.lightning.backend).const(effects)) ===
        'phoenixd',
    }),
  )
  .addDependency(
    sdk.Dependency.optional('lnbits', {
      description: depLnbitsDescription,
      metadata: {
        title: 'LNbits',
        icon: 'https://raw.githubusercontent.com/Start9Labs/lnbits-startos/refs/heads/master/icon.svg',
      },
      // The first LNbits package with the 1.7 payment API this backend uses.
      versionRange: '>=1.7.1:0',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        (await configYaml.read((c) => c.lightning.backend).const(effects)) ===
        'lnbits',
    }),
  )
  .addDependency(
    // Fulcrum is the onchain chain source, so it is required only while
    // onchain deposits and withdrawals are switched on, which needs phoenixd.
    sdk.Dependency.optional('fulcrum', {
      description: depFulcrumDescription,
      metadata: {
        title: 'Fulcrum',
        icon: 'https://raw.githubusercontent.com/Start9Labs/fulcrum-startos/refs/heads/master/icon.png',
      },
      versionRange: '>=2.1.4:0',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        (await configYaml
          .read((c) => c.lightning.backend === 'phoenixd' && c.onchain.enabled)
          .const(effects)) ?? false,
    }),
  )
