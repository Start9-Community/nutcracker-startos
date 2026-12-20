import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.22.1:9',
  releaseNotes: {
    en_US:
      "New mints choose their Lightning backend once at setup: phoenixd, as before, or a single LNbits wallet that holds only the mint's funds. With LNbits, Lightning deposits are open and onchain is unavailable. Existing mints stay on phoenixd.",
    es_ES:
      'Las nuevas casas de moneda eligen su backend Lightning una sola vez al configurarse: phoenixd, como hasta ahora, o una única cartera de LNbits que solo guarda los fondos de la casa de moneda. Con LNbits, los depósitos Lightning están abiertos y onchain no está disponible. Las casas de moneda existentes siguen con phoenixd.',
    de_DE:
      'Neue Mints wählen ihr Lightning-Backend einmalig bei der Einrichtung: phoenixd wie bisher oder eine einzelne LNbits-Wallet, die nur das Guthaben des Mints hält. Mit LNbits sind Lightning-Einzahlungen offen und Onchain ist nicht verfügbar. Bestehende Mints bleiben bei phoenixd.',
    pl_PL:
      'Nowe mennice wybierają backend Lightning raz podczas konfiguracji: phoenixd, jak dotąd, albo jeden portfel LNbits przechowujący wyłącznie środki mennicy. Z LNbits wpłaty Lightning są otwarte, a onchain jest niedostępny. Istniejące mennice pozostają przy phoenixd.',
    fr_FR:
      'Les nouveaux mints choisissent leur backend Lightning une seule fois à la configuration : phoenixd, comme avant, ou un seul portefeuille LNbits qui ne contient que les fonds du mint. Avec LNbits, les dépôts Lightning sont ouverts et l’onchain est indisponible. Les mints existants restent sur phoenixd.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
