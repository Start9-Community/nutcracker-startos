import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.22.1:6',
  releaseNotes: {
    en_US: 'Updates the Marketplace icon to match the Nutcracker dashboard.',
    es_ES:
      'Actualiza el icono del Marketplace para que coincida con el del panel de Nutcracker.',
    de_DE:
      'Das Marketplace-Symbol entspricht jetzt dem Symbol im Nutcracker-Dashboard.',
    pl_PL: 'Ikona w Marketplace jest teraz taka sama jak w panelu Nutcracker.',
    fr_FR:
      'L’icône du Marketplace correspond désormais à celle du tableau de bord Nutcracker.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
