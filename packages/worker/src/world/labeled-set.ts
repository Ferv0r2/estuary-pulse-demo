import { judgeMention, type LabeledItem } from '../llm/judge.ts';
import { COINS } from './coins.ts';
import { mulberry32 } from './random.ts';

// 100 short texts, each paired with one coin and a human yes/no: "is this text about that coin?"
// The texts are invented; the label is the ground truth the judge is scored against.

type Template = { coin: string; text: string; label: boolean };

const AMBIGUOUS: Template[] = [
  { coin: 'near', text: 'Desks brace for near-term swings as options expire', label: false },
  { coin: 'near', text: 'Stocks close near the highs of the session', label: false },
  { coin: 'near', text: 'Exchange volumes stay near record levels on spot desks', label: false },
  { coin: 'sol', text: 'Sol Resorts posts record bookings for the holidays', label: false },
  { coin: 'sol', text: 'Sol Resorts starts accepting stablecoin payments at checkout', label: false },
  { coin: 'op', text: 'Op-ed: custody standards matter more than token listings', label: false },
  { coin: 'op', text: 'Photo op at the exchange opening draws a crowd', label: false },
  { coin: 'ton', text: 'A ton of small token listings land on exchanges this week', label: false },
  { coin: 'ton', text: 'Shipping rates per ton fall for the third month', label: false },
  { coin: 'atom', text: 'Not an atom of doubt left, says the bank chief', label: false },
  { coin: 'dot', text: 'Dot-com era lessons for today\'s token listings', label: false },
  { coin: 'dot', text: 'Connect the dot between exchange outflows and stablecoin supply', label: false },
  { coin: 'uni', text: 'Uni students rush to crypto wallets for campus payments', label: false },
  { coin: 'link', text: 'Link in bio: the exchange posts its proof of reserves', label: false },
  { coin: 'link', text: 'City approves a rail link to the new airport', label: false },
  { coin: 'apt', text: 'An apt comparison: exchange listings and penny stocks', label: false },
  { coin: 'arb', text: 'Arb desks widen spreads on exchange pairs during the outage', label: false },
  { coin: 'arb', text: 'Arb funds close the gap between spot and futures prices', label: false },
  { coin: 'ada', text: 'ADA compliance audit planned for hotel websites', label: false },
  { coin: 'sui', text: 'Sui generis: a court calls the merger unique', label: false },
  { coin: 'doge', text: 'Doge the shiba stars in a pet food ad', label: false },
  { coin: 'near', text: 'Wallet balances near zero after the token unlock', label: false },
  { coin: 'op', text: 'Ops team restores exchange withdrawals after maintenance', label: false },
  { coin: 'ton', text: 'Validators stake a ton of tokens ahead of the vote on-chain', label: false },
];

const POSITIVE: ((c: { symbol: string; name: string }) => string)[] = [
  (c) => `$${c.symbol} open interest climbs on two venues`,
  (c) => `${c.name} validators approve a fee change`,
  (c) => `Desk buys ${c.symbol} spot ahead of the weekend`,
  (c) => `${c.symbol} staking yield edges up on exchanges`,
  (c) => `Wallet adds ${c.symbol} swaps for retail users`,
  (c) => `${c.name} developers ship a client update`,
  (c) => `Fund trims its ${c.symbol} position, filing shows`,
  (c) => `${c.symbol} futures basis widens on the spot desk`,
];

// Lower-case shorthand a human reads as the coin, which the judge scores in the middle.
const LOWERCASE_POSITIVE: Template[] = [
  { coin: 'sol', text: 'sol staking flows pick up on exchanges', label: true },
  { coin: 'link', text: 'link holders move tokens off exchange', label: true },
  { coin: 'arb', text: 'arb token unlock lands on the exchange calendar', label: true },
  { coin: 'op', text: 'op token claims open for wallet users', label: true },
  { coin: 'near', text: 'near validators vote on staking rewards', label: true },
  { coin: 'dot', text: 'dot staking rewards drop after the chain upgrade', label: true },
];

export function labeledSet(): LabeledItem[] {
  const rand = mulberry32(20261217);
  const coins = COINS.filter((c) => c.id !== 'usdc');
  const templates: Template[] = [...AMBIGUOUS, ...LOWERCASE_POSITIVE];
  while (templates.length < 100) {
    const coin = coins[Math.floor(rand() * coins.length)]!;
    const make = POSITIVE[Math.floor(rand() * POSITIVE.length)]!;
    const text = make(coin);
    if (!templates.some((t) => t.text === text)) templates.push({ coin: coin.id, text, label: true });
  }
  // A second pass of word-ticker negatives, so both classes are well represented.
  const extraNegatives: Template[] = [
    { coin: 'near', text: 'Tokens trade near support after the listing', label: false },
    { coin: 'sol', text: 'Sol Resorts adds a crypto wallet at the front desk', label: false },
    { coin: 'link', text: 'Missing link: exchange outflows and stablecoin minting', label: false },
    { coin: 'op', text: 'Op-ed: why exchanges should publish liquidity reports', label: false },
    { coin: 'ton', text: 'A ton of stablecoin supply moved on-chain overnight', label: false },
    { coin: 'atom', text: 'Atom smasher upgrade delayed at the research lab', label: false },
    { coin: 'uni', text: 'Uni league finals sold out in an hour', label: false },
    { coin: 'apt', text: 'An apt warning on leverage from the exchange chief', label: false },
    { coin: 'dot', text: 'Polka dot fashion returns, retailers say', label: false },
    { coin: 'arb', text: 'Arb desks pile into the spot and futures basis trade', label: false },
  ];
  const finalSet = [...templates.slice(0, 90), ...extraNegatives];

  return finalSet.map((t, i) => {
    const coin = COINS.find((c) => c.id === t.coin)!;
    return { id: `L${String(i + 1).padStart(3, '0')}`, text: t.text, coin: t.coin, label: t.label, confidence: judgeMention(t.text, coin) ?? 0 };
  });
}
