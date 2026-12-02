import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.22.1:7',
  releaseNotes: {
    en_US: 'Verifies Lightning settlement and updates withdrawal fee reserves.',
    es_ES:
      'Verifica la liquidación Lightning y actualiza la reserva de comisiones.',
    de_DE: 'Prüft Lightning-Zahlungen und aktualisiert die Gebührenreserve.',
    pl_PL: 'Sprawdza rozliczenia Lightning i aktualizuje rezerwę na opłaty.',
    fr_FR: 'Vérifie les règlements Lightning et ajuste la réserve de frais.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
