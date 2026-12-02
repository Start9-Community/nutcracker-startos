import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.22.1:7',
  releaseNotes: {
    en_US:
      'Pauses Lightning deposits until phoenixd reports how much of each payment is spendable, which stock phoenixd 0.9.2 does not; redemptions, and onchain deposits where enabled, continue. Lightning withdrawals now reserve at least phoenixd’s routing fee, and older withdrawal quotes with a smaller reserve are refused.',
    es_ES:
      'Pausa los depósitos Lightning hasta que phoenixd informe del importe disponible de cada pago, algo que phoenixd 0.9.2 de serie no hace; los canjes y, si están activados, los depósitos onchain continúan. Los retiros Lightning reservan ahora al menos la comisión de enrutamiento de phoenixd, y se rechazan los presupuestos de retiro anteriores con una reserva menor.',
    de_DE:
      'Pausiert Lightning-Einzahlungen, bis phoenixd den verfügbaren Betrag jeder Zahlung meldet, was das unveränderte phoenixd 0.9.2 nicht tut; Einlösungen und, falls aktiviert, Onchain-Einzahlungen laufen weiter. Lightning-Auszahlungen reservieren jetzt mindestens die Routing-Gebühr von phoenixd, und ältere Auszahlungsangebote mit kleinerer Reserve werden abgelehnt.',
    pl_PL:
      'Wstrzymuje wpłaty Lightning, dopóki phoenixd nie zacznie zgłaszać dostępnej kwoty każdej płatności, czego standardowy phoenixd 0.9.2 nie robi; wykupy oraz, jeśli są włączone, wpłaty onchain działają dalej. Wypłaty Lightning rezerwują teraz co najmniej opłatę routingową phoenixd, a starsze wyceny wypłat z mniejszą rezerwą są odrzucane.',
    fr_FR:
      'Suspend les dépôts Lightning jusqu’à ce que phoenixd indique le montant disponible de chaque paiement, ce que phoenixd 0.9.2 standard ne fait pas ; les rachats et, s’ils sont activés, les dépôts onchain continuent. Les retraits Lightning réservent désormais au moins les frais de routage de phoenixd, et les anciens devis de retrait avec une réserve plus faible sont refusés.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
