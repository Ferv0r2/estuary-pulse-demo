import type { CoinId } from './coins.ts';

// Every headline, publisher, company and person below is invented.

export type WorldNews = {
  id: string;
  publisher: string;
  headline: string;
  body: string;
  /** Hours before NOW. */
  at: number;
  /** The price effect the world applies. The worker never reads this. */
  impact?: { asset: CoinId; pct: number }[];
  issue?: {
    title: string;
    /** Clause after "after ...", in English and in Spanish (subjunctive, after "que"). */
    whatEn: string;
    whatEs: string;
    contextEn: string;
    contextEs: string;
    /** The sentence of `body` the draft quotes. */
    quote: string;
  };
};

export const NEWS: WorldNews[] = [
  {
    id: 'n-sol-basket',
    publisher: 'Mempool Times',
    headline: 'Brightwater Fund files for a spot SOL basket product',
    body: 'Brightwater Fund filed paperwork on Wednesday for a basket product that holds spot SOL alongside staking rewards. "Demand from wealth managers has doubled since the summer," said Ines Varga, the fund\'s head of digital assets. The filing lists a 0.45% annual fee and a seed of 40,000 SOL.',
    at: 5.8,
    impact: [{ asset: 'sol', pct: 6.4 }],
    issue: {
      title: 'SOL climbs after Brightwater files for a spot basket',
      whatEn: 'Brightwater Fund filed for a spot SOL basket product',
      whatEs: 'Brightwater Fund solicitara un producto de cesta con SOL al contado',
      contextEn: 'The filing lists a 0.45% annual fee and a seed of 40,000 SOL.',
      contextEs: 'La solicitud fija una comisión anual del 0,45 % y una dotación inicial de 40.000 SOL.',
      quote: '"Demand from wealth managers has doubled since the summer," said Ines Varga, the fund\'s head of digital assets.',
    },
  },
  {
    id: 'n-link-ferrous',
    publisher: 'Ledgerline',
    headline: 'Ferrous Bank pilots tokenized deposits priced by LINK oracle feeds',
    body: 'Ferrous Bank said it will settle tokenized deposits for 12 corporate clients using Chainlink price feeds. "We wanted a price source our auditors already understand," said treasury lead Omar Haddad. The pilot runs for 90 days.',
    at: 1.6,
    impact: [{ asset: 'link', pct: 4.6 }],
    issue: {
      title: 'LINK rises as Ferrous Bank pilots oracle-priced deposits',
      whatEn: 'Ferrous Bank announced a deposit pilot priced by Chainlink feeds',
      whatEs: 'Ferrous Bank anunciara un piloto de depósitos con precios de Chainlink',
      contextEn: 'The pilot covers 12 corporate clients and runs for 90 days.',
      contextEs: 'El piloto incluye a 12 clientes corporativos y dura 90 días.',
      quote: '"We wanted a price source our auditors already understand," said treasury lead Omar Haddad.',
    },
  },
  {
    id: 'n-arb-fable',
    publisher: 'Blockfront Daily',
    headline: 'Fable Capital moves 40M ARB to exchange wallets, trackers show',
    body: 'On-chain trackers flagged transfers of 40M ARB from wallets linked to Fable Capital to two exchange deposit addresses. "Moves of this size usually precede a sale," said analyst Priya Raman of Slipstream Research. Fable Capital did not respond to a request for comment.',
    at: 8.5,
    impact: [{ asset: 'arb', pct: -5.6 }, { asset: 'op', pct: -1.2 }],
    issue: {
      title: 'ARB slides after Fable Capital moves 40M tokens to exchanges',
      whatEn: 'trackers flagged 40M ARB moving to exchange wallets',
      whatEs: 'los rastreadores detectaran 40M ARB enviados a monederos de exchanges',
      contextEn: 'The transfers went to two exchange deposit addresses.',
      contextEs: 'Las transferencias fueron a dos direcciones de depósito de exchanges.',
      quote: '"Moves of this size usually precede a sale," said analyst Priya Raman of Slipstream Research.',
    },
  },
  {
    id: 'n-sui-harborline',
    publisher: 'Chain Courier',
    headline: 'Harborline exchange adds SUI staking for retail accounts',
    body: 'Harborline will let retail customers in 31 countries stake SUI from their exchange balance starting today. "Staking was the most requested feature in our last two surveys," said product chief Lena Ortiz. Rewards are paid daily.',
    at: 0.67,
    impact: [{ asset: 'sui', pct: 5.8 }],
    issue: {
      title: 'SUI jumps as Harborline opens retail staking',
      whatEn: 'Harborline opened SUI staking to retail accounts',
      whatEs: 'Harborline abriera el staking de SUI a cuentas minoristas',
      contextEn: 'The feature is live in 31 countries and pays rewards daily.',
      contextEs: 'La función está activa en 31 países y paga recompensas a diario.',
      quote: '"Staking was the most requested feature in our last two surveys," said product chief Lena Ortiz.',
    },
  },
  {
    id: 'n-avax-lumen',
    publisher: 'The Hashrate',
    headline: 'Game studio Lumen Forge launches its title on an Avalanche L1',
    body: 'Lumen Forge launched its strategy game on a dedicated Avalanche chain, with 250,000 players on the waitlist. "We needed our own block space before the season starts," said studio founder Theo Lindqvist. In-game items trade on the chain from day one.',
    at: 0.42,
    impact: [{ asset: 'avax', pct: 3.9 }],
    issue: {
      title: 'AVAX gains as Lumen Forge launches on its own Avalanche chain',
      whatEn: 'Lumen Forge launched its game on a dedicated Avalanche chain',
      whatEs: 'Lumen Forge lanzara su juego en una cadena propia de Avalanche',
      contextEn: 'The studio says 250,000 players are on the waitlist.',
      contextEs: 'El estudio afirma que hay 250.000 jugadores en la lista de espera.',
      quote: '"We needed our own block space before the season starts," said studio founder Theo Lindqvist.',
    },
  },
  {
    id: 'n-doge-kitepay',
    publisher: 'Northgate Markets Desk',
    headline: 'Payments app Kitepay pauses DOGE checkout after a fee spike',
    body: 'Kitepay paused DOGE checkout for its 1.8M merchants after network fees tripled during a mint rush. "We will turn it back on once fees settle," a Kitepay spokesperson said. Card and stablecoin checkout are not affected.',
    at: 0.17,
    impact: [{ asset: 'doge', pct: -4.4 }],
    issue: {
      title: 'DOGE drops as Kitepay pauses checkout for merchants',
      whatEn: 'Kitepay paused DOGE checkout for its merchants',
      whatEs: 'Kitepay pausara el pago con DOGE para sus comercios',
      contextEn: 'The pause covers 1.8M merchants; card checkout is not affected.',
      contextEs: 'La pausa afecta a 1,8M comercios; el pago con tarjeta no cambia.',
      quote: '"We will turn it back on once fees settle," a Kitepay spokesperson said.',
    },
  },
  {
    id: 'n-eth-tallyrand',
    publisher: 'Gwei Gazette',
    headline: 'Staking provider Tallyrand cuts its ETH validator fee to 3%',
    body: 'Tallyrand lowered its fee on ETH staking rewards from 8% to 3% for new deposits. "Fees were the main reason clients ran their own validators," said chief executive Dara Quinn. Existing deposits move to the new fee in January.',
    at: 30,
    impact: [{ asset: 'eth', pct: 2.2 }],
    issue: {
      title: 'ETH firms as Tallyrand cuts validator fees',
      whatEn: 'Tallyrand cut its ETH validator fee',
      whatEs: 'Tallyrand redujera su comisión de validación de ETH',
      contextEn: 'The fee on new deposits falls from 8% to 3%.',
      contextEs: 'La comisión para nuevos depósitos baja del 8 % al 3 %.',
      quote: '"Fees were the main reason clients ran their own validators," said chief executive Dara Quinn.',
    },
  },
  {
    id: 'n-btc-coldridge',
    publisher: 'Blockfront Daily',
    headline: 'Miner Coldridge Power sells 1,200 BTC to fund new sites',
    body: 'Coldridge Power sold 1,200 BTC over the past week to pay for two new mining sites, according to a shareholder letter. "We are building ahead of the next difficulty cycle," said chief financial officer Marta Silva. The company still holds 3,400 BTC.',
    at: 50,
    impact: [{ asset: 'btc', pct: -2.1 }],
    issue: {
      title: 'BTC dips after Coldridge Power sells 1,200 coins',
      whatEn: 'Coldridge Power disclosed a sale of 1,200 BTC',
      whatEs: 'Coldridge Power revelara una venta de 1.200 BTC',
      contextEn: 'The miner says it still holds 3,400 BTC.',
      contextEs: 'La minera afirma que aún conserva 3.400 BTC.',
      quote: '"We are building ahead of the next difficulty cycle," said chief financial officer Marta Silva.',
    },
  },
  {
    id: 'n-op-pocketline',
    publisher: 'Chain Courier',
    headline: 'Retail app Pocketline moves its rewards program to OP Mainnet',
    body: 'Pocketline will move rewards for its 4M users to OP Mainnet next month. "Our users should not need to know what a gas fee is," said founder Kai Mensah. The app will pay network fees on behalf of users.',
    at: 70,
    impact: [{ asset: 'op', pct: 3.1 }],
    issue: {
      title: 'OP rises as Pocketline moves rewards on-chain',
      whatEn: 'Pocketline said it will move its rewards program to OP Mainnet',
      whatEs: 'Pocketline dijera que trasladará su programa de recompensas a OP Mainnet',
      contextEn: 'The move covers 4M users, and the app will pay their network fees.',
      contextEs: 'El cambio cubre a 4M usuarios y la app pagará sus comisiones de red.',
      quote: '"Our users should not need to know what a gas fee is," said founder Kai Mensah.',
    },
  },
  {
    id: 'n-ton-quayside',
    publisher: 'Ledgerline',
    headline: 'Bot platform Quayside adds TON tipping in 14 markets',
    body: 'Quayside added TON tipping for creators in 14 markets, settled inside chat. "Tipping inside the chat doubled creator payouts in our test," said growth lead Sana Iqbal. Creators can cash out to a bank card.',
    at: 20,
    impact: [{ asset: 'ton', pct: 2.7 }],
    issue: {
      title: 'TON rises as Quayside adds in-chat tipping',
      whatEn: 'Quayside added TON tipping in 14 markets',
      whatEs: 'Quayside añadiera propinas en TON en 14 mercados',
      contextEn: 'Tipping is live for creators in 14 markets.',
      contextEs: 'Las propinas ya funcionan para creadores en 14 mercados.',
      quote: '"Tipping inside the chat doubled creator payouts in our test," said growth lead Sana Iqbal.',
    },
  },
  {
    id: 'n-uni-corvane',
    publisher: 'Northgate Markets Desk',
    headline: 'Brokerage Corvane routes crypto orders through on-chain pools',
    body: 'Corvane will route part of its crypto order flow through Uniswap pools, starting with 5 pairs. "On-chain pools beat our dealer quotes on 3 of 5 pairs," said head of trading Felix Brandt. The rest of the flow stays with dealers.',
    at: 44,
    impact: [{ asset: 'uni', pct: 3.3 }],
    issue: {
      title: 'UNI gains as Corvane routes orders on-chain',
      whatEn: 'Corvane said it will route orders through Uniswap pools',
      whatEs: 'Corvane dijera que enviará órdenes a los pools de Uniswap',
      contextEn: 'Routing starts with 5 pairs.',
      contextEs: 'El enrutamiento empieza con 5 pares.',
      quote: '"On-chain pools beat our dealer quotes on 3 of 5 pairs," said head of trading Felix Brandt.',
    },
  },
  {
    id: 'n-aave-marrow',
    publisher: 'Slipstream Research',
    headline: 'Lending desk Marrow Credit opens a $250M USDC line on Aave',
    body: 'Marrow Credit opened a $250M USDC credit line on Aave for institutional borrowers. "Clients wanted collateral rules they can read on-chain," said partner Ruth Abiodun. Loans are overcollateralized at 150%.',
    at: 110,
    impact: [{ asset: 'aave', pct: 2.9 }],
    issue: {
      title: 'AAVE rises as Marrow Credit opens a $250M line',
      whatEn: 'Marrow Credit opened a $250M USDC line on Aave',
      whatEs: 'Marrow Credit abriera una línea de 250M USDC en Aave',
      contextEn: 'Loans are overcollateralized at 150%.',
      contextEs: 'Los préstamos tienen una garantía del 150 %.',
      quote: '"Clients wanted collateral rules they can read on-chain," said partner Ruth Abiodun.',
    },
  },
  {
    id: 'n-xrp-pacifica',
    publisher: 'Mempool Times',
    headline: 'Pacifica Transfer expands its XRP corridor to 6 countries',
    body: 'Remittance firm Pacifica Transfer now settles payouts in 6 countries over XRP. "Settlement went from two days to under a minute," said operations head Luis Romero. Fees for senders are unchanged.',
    at: 21,
    impact: [{ asset: 'xrp', pct: 2.4 }],
    issue: {
      title: 'XRP rises as Pacifica Transfer adds corridors',
      whatEn: 'Pacifica Transfer expanded its XRP corridor to 6 countries',
      whatEs: 'Pacifica Transfer ampliara su corredor de XRP a 6 países',
      contextEn: 'Payouts now settle over XRP in 6 countries.',
      contextEs: 'Los pagos ya se liquidan con XRP en 6 países.',
      quote: '"Settlement went from two days to under a minute," said operations head Luis Romero.',
    },
  },
  {
    id: 'n-apt-driftwood',
    publisher: 'The Hashrate',
    headline: 'Aptos exchange Driftwood reports $410M in weekly volume',
    body: 'Driftwood, an exchange built on Aptos, reported $410M in trading volume last week. "Most of the new volume came from market makers we onboarded in November," said co-founder Ama Owusu. The exchange lists 22 pairs.',
    at: 95,
    impact: [{ asset: 'apt', pct: 2.6 }],
  },
  {
    id: 'n-dot-ember',
    publisher: 'Gwei Gazette',
    headline: 'Game studio Ember & Co raises $18M to build on Polkadot',
    body: 'Ember & Co raised $18M to build a card game on its own Polkadot chain. "Shared security meant we did not need to recruit validators," said studio head Noor Aziz. A public test opens in March.',
    at: 140,
    impact: [{ asset: 'dot', pct: 2.3 }],
  },
  {
    id: 'n-near-stillpoint',
    publisher: 'Ledgerline',
    headline: 'Wallet maker Stillpoint adds NEAR account abstraction',
    body: 'Stillpoint added NEAR accounts that recover through email, with no seed phrase. "Lost seed phrases were half of our support tickets," said founder Mira Kovac. The feature ships to 600,000 users this week.',
    at: 60,
    impact: [{ asset: 'near', pct: 2.1 }],
  },
  {
    id: 'n-eth-gas',
    publisher: 'Gwei Gazette',
    headline: 'ETH gas fees fall to their lowest level since March',
    body: 'Median ETH transfer fees fell to $0.04 this week, the lowest since March. Rollup batches now make up 61% of block space.',
    at: 3,
  },
  {
    id: 'n-btc-hashrate',
    publisher: 'The Hashrate',
    headline: 'BTC hashrate sets a new high, pool data shows',
    body: 'Seven-day average BTC hashrate rose to a new high, according to data from three mining pools. New sites in cold climates account for most of the growth.',
    at: 15,
  },
  {
    id: 'n-ada-roadmap',
    publisher: 'Chain Courier',
    headline: 'ADA developers publish a roadmap for first-quarter upgrades',
    body: 'Cardano developers published a roadmap with 4 upgrades planned for the first quarter. ADA holders vote on two of them.',
    at: 80,
  },
  {
    id: 'n-ltc-transactions',
    publisher: 'Mempool Times',
    headline: 'Litecoin processes 2.1M transactions in a single day',
    body: 'The Litecoin network processed 2.1M transactions on Monday, a record. Most were small LTC transfers between payment processors.',
    at: 40,
  },
  {
    id: 'n-usdc-supply',
    publisher: 'Slipstream Research',
    headline: 'USDC supply on Ethereum rises 3% this week',
    body: 'Circulating USDC on Ethereum rose 3% over seven days. Lending markets absorbed most of the new supply.',
    at: 22,
  },
  {
    id: 'n-atom-ibc',
    publisher: 'Ledgerline',
    headline: 'Cosmos hub IBC transfers hit 1M in a week',
    body: 'IBC transfers through the Cosmos hub passed 1M in a week for the first time. ATOM staking participation held at 61%.',
    at: 120,
  },
  // Background coverage: older items that give each asset chart several pins.
  { id: 'n-sol-halyard', publisher: 'The Hashrate', headline: 'Halyard Labs ships a fee-market patch for its SOL validator client', body: 'Halyard Labs shipped a patch to its SOL validator client that changes how priority fees are ordered. Validators holding 18% of stake upgraded within a day.', at: 40, impact: [{ asset: 'sol', pct: 1.6 }] },
  { id: 'n-sol-brightline', publisher: 'Blockfront Daily', headline: 'Exchange Brightline pauses SOL withdrawals for wallet maintenance', body: 'Brightline paused SOL withdrawals for two hours while it rotated hot wallet keys. Deposits and trading on the exchange continued.', at: 96, impact: [{ asset: 'sol', pct: -2.2 }] },
  { id: 'n-sol-volume', publisher: 'Slipstream Research', headline: 'SOL spot volume on on-chain exchanges tops $2B for the week', body: 'Weekly SOL spot volume on on-chain exchanges passed $2B, led by two new liquidity venues.', at: 134, impact: [{ asset: 'sol', pct: 1.4 }] },
  { id: 'n-arb-grants', publisher: 'Chain Courier', headline: 'ARB grants program funds 24 wallet and game teams', body: 'The ARB grants program approved funding for 24 teams building wallet and game apps on the chain.', at: 60, impact: [{ asset: 'arb', pct: 1.2 }] },
  { id: 'n-arb-batches', publisher: 'Gwei Gazette', headline: 'ARB rollup fees fall after a batch compression upgrade', body: 'Median ARB rollup fees fell by a third after a batch compression upgrade reached the chain.', at: 112, impact: [{ asset: 'arb', pct: 1.0 }] },
  { id: 'n-link-tessaly', publisher: 'Northgate Markets Desk', headline: 'Insurer Tessaly Mutual prices weather claims with LINK data feeds', body: 'Tessaly Mutual will settle parametric weather claims on-chain using LINK data feeds.', at: 50, impact: [{ asset: 'link', pct: 1.3 }] },
  { id: 'n-link-pool', publisher: 'Ledgerline', headline: 'LINK staking pool fills its 45M token cap in a day', body: 'A new LINK staking pool reached its 45M token cap within a day of opening.', at: 140, impact: [{ asset: 'link', pct: 1.7 }] },
  { id: 'n-sui-kiteforge', publisher: 'The Hashrate', headline: 'SUI game launcher Kiteforge passes 300,000 wallets', body: 'Kiteforge, a game launcher on the SUI chain, passed 300,000 wallets after adding two titles.', at: 70, impact: [{ asset: 'sui', pct: 1.5 }] },
  { id: 'n-doge-loopcast', publisher: 'Chain Courier', headline: 'Streaming site Loopcast adds DOGE tipping for creators', body: 'Loopcast added DOGE tipping for creators, paid out from an exchange wallet each day.', at: 80, impact: [{ asset: 'doge', pct: 1.8 }] },
  { id: 'n-avax-corlund', publisher: 'Mempool Times', headline: 'Regional bank Corlund tests the AVAX chain for bond settlement', body: 'Corlund Bank settled a test bond issue on an AVAX chain, with tokens held in a custody wallet.', at: 100, impact: [{ asset: 'avax', pct: 1.5 }] },
  { id: 'n-xrp-sablewire', publisher: 'Northgate Markets Desk', headline: 'Payment firm Sablewire routes 8% of payouts over XRP', body: 'Sablewire now routes 8% of its payouts over XRP, using exchange liquidity at both ends.', at: 90, impact: [{ asset: 'xrp', pct: 1.1 }] },
  { id: 'n-ton-swaps', publisher: 'Ledgerline', headline: 'Wallet app Quayside Pay adds TON swaps', body: 'Quayside Pay added TON swaps inside its wallet, routed through two on-chain exchanges.', at: 120, impact: [{ asset: 'ton', pct: 1.2 }] },
  // Ambiguous mentions: the judge has to reject these.
  {
    id: 'n-options-expiry',
    publisher: 'Northgate Markets Desk',
    headline: 'Desks brace for near-term swings as quarterly options expire',
    body: 'Traders expect near-term swings as quarterly options expire on Friday. Open interest is concentrated around round-number strikes.',
    at: 0.9,
  },
  {
    id: 'n-sol-resorts',
    publisher: 'Blockfront Daily',
    headline: 'Hotel chain Sol Resorts starts accepting stablecoin payments',
    body: 'Sol Resorts, a hotel chain with 40 properties, now accepts USDC at checkout. Guests can pay from any wallet that supports it.',
    at: 12,
  },
  {
    id: 'n-custody-oped',
    publisher: 'Slipstream Research',
    headline: 'Op-ed: custody standards matter more than token listings',
    body: 'An op-ed argues that exchanges should publish custody audits before adding new tokens. The author points to a ton of small listings with thin liquidity.',
    at: 36,
  },
];
