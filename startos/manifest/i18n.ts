export const short = {
  en_US: 'Nutshell, cracked open: a Cashu eCash mint on phoenixd or LNbits',
  es_ES:
    'Nutshell, abierto: una casa de moneda Cashu de eCash con phoenixd o LNbits',
  de_DE: 'Nutshell, geknackt: ein Cashu-eCash-Mint mit phoenixd oder LNbits',
  pl_PL: 'Nutshell, rozłupany: mennica eCash Cashu z phoenixd lub LNbits',
  fr_FR: 'Nutshell, ouvert : un mint eCash Cashu avec phoenixd ou LNbits',
}

export const long = {
  en_US:
    'Nutcracker is the Nutshell Cashu mint with changes upstream has not shipped yet. It issues and redeems Chaumian eCash backed by bitcoin, settles Lightning through your own phoenixd node or one wallet in your LNbits, and with phoenixd can take deposits and pay withdrawals onchain (NUT-30), with your Fulcrum server as the chain source.',
  es_ES:
    'Nutcracker es la casa de moneda Cashu Nutshell con cambios que el proyecto original aún no ha publicado. Emite y canjea eCash chaumiano respaldado por bitcoin, liquida Lightning a través de tu propio nodo phoenixd o de una cartera de tu LNbits y, con phoenixd, puede recibir depósitos y pagar retiros onchain (NUT-30), con tu servidor Fulcrum como fuente de la cadena.',
  de_DE:
    'Nutcracker ist der Cashu-Mint Nutshell mit Änderungen, die das Originalprojekt noch nicht veröffentlicht hat. Er gibt Chaumsches eCash mit Bitcoin-Deckung aus und löst es ein, wickelt Lightning über deinen eigenen phoenixd-Knoten oder eine Wallet in deinem LNbits ab und kann mit phoenixd Einzahlungen und Auszahlungen onchain abwickeln (NUT-30), mit deinem Fulcrum-Server als Blockchain-Quelle.',
  pl_PL:
    'Nutcracker to mennica Cashu Nutshell ze zmianami, których projekt źródłowy jeszcze nie wydał. Emituje i wykupuje chaumowski eCash zabezpieczony bitcoinem, rozlicza Lightning przez Twój własny węzeł phoenixd lub jeden portfel w Twoim LNbits, a z phoenixd może przyjmować wpłaty oraz realizować wypłaty onchain (NUT-30), korzystając z Twojego serwera Fulcrum jako źródła danych łańcucha.',
  fr_FR:
    "Nutcracker est le mint Cashu Nutshell avec des changements que le projet d'origine n'a pas encore publiés. Il émet et rachète de l'eCash chaumien adossé à bitcoin, règle Lightning via votre propre nœud phoenixd ou un portefeuille de votre LNbits et, avec phoenixd, peut recevoir des dépôts et payer des retraits onchain (NUT-30), avec votre serveur Fulcrum comme source de la chaîne.",
}

export const depPhoenixdDescription = {
  en_US:
    'Settles the Lightning payments and onchain withdrawals that back the mint, when phoenixd is the chosen Lightning backend.',
  es_ES:
    'Liquida los pagos Lightning y los retiros onchain que respaldan la casa de moneda, cuando phoenixd es el backend Lightning elegido.',
  de_DE:
    'Wickelt die Lightning-Zahlungen und Onchain-Auszahlungen ab, die den Mint decken, wenn phoenixd das gewählte Lightning-Backend ist.',
  pl_PL:
    'Rozlicza płatności Lightning i wypłaty onchain stanowiące pokrycie mennicy, gdy phoenixd jest wybranym backendem Lightning.',
  fr_FR:
    'Règle les paiements Lightning et les retraits onchain qui adossent le mint, lorsque phoenixd est le backend Lightning choisi.',
}

export const depFulcrumDescription = {
  en_US:
    'Supplies chain data for onchain deposits and withdrawals, when they are switched on.',
  es_ES:
    'Proporciona los datos de la cadena para depósitos y retiros onchain, cuando están activados.',
  de_DE:
    'Liefert Blockchain-Daten für Onchain-Einzahlungen und -Auszahlungen, wenn sie eingeschaltet sind.',
  pl_PL: 'Dostarcza dane łańcucha dla wpłat i wypłat onchain, gdy są włączone.',
  fr_FR:
    'Fournit les données de la chaîne pour les dépôts et retraits onchain, lorsqu’ils sont activés.',
}

export const depLnbitsDescription = {
  en_US:
    'Holds the one wallet that backs the mint, when LNbits is the chosen Lightning backend.',
  es_ES:
    'Guarda la única cartera que respalda la casa de moneda, cuando LNbits es el backend Lightning elegido.',
  de_DE:
    'Hält die eine Wallet, die den Mint deckt, wenn LNbits das gewählte Lightning-Backend ist.',
  pl_PL:
    'Przechowuje jedyny portfel stanowiący pokrycie mennicy, gdy LNbits jest wybranym backendem Lightning.',
  fr_FR:
    'Contient l’unique portefeuille qui adosse le mint, lorsque LNbits est le backend Lightning choisi.',
}
