import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.22.1:8',
  releaseNotes: {
    en_US:
      'Limits onchain deposit sweeps to 64 inputs and 5% in mining fees. New deposit outputs must meet the configured minimum. Previously confirmed deposits keep their credit.',
    es_ES:
      'Limita los barridos a 64 entradas y a un 5% en comisiones de minería. Las nuevas salidas deben alcanzar el mínimo. Los depósitos ya confirmados conservan su crédito.',
    de_DE:
      'Einzahlungen werden mit höchstens 64 Eingängen und 5% Mining-Gebühren weitergeleitet. Neue Einzahlungsausgänge müssen den Mindestbetrag erreichen. Bereits bestätigte Einzahlungen behalten ihre Gutschrift.',
    pl_PL:
      'Transakcje zbiorcze mają najwyżej 64 wejścia i 5% opłaty górniczej. Nowe wyjścia wpłat muszą osiągnąć minimum. Wcześniej potwierdzone wpłaty zachowują uznanie.',
    fr_FR:
      'Les transferts groupés utilisent au plus 64 entrées et 5% de frais de minage. Les nouvelles sorties de dépôt doivent atteindre le minimum. Les dépôts déjà confirmés conservent leur crédit.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
