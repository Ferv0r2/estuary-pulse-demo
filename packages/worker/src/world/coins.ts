import type { Relation } from '../docs.ts';

/** Real tickers, fictional prices. `base` is the price 7 days before NOW, `vol` the hourly sigma. */
export const COINS = [
  { id: 'btc', symbol: 'BTC', name: 'Bitcoin', base: 97_400, vol: 0.0022 },
  { id: 'eth', symbol: 'ETH', name: 'Ethereum', base: 3_620, vol: 0.0028 },
  { id: 'sol', symbol: 'SOL', name: 'Solana', base: 171, vol: 0.0032 },
  { id: 'xrp', symbol: 'XRP', name: 'XRP', base: 2.31, vol: 0.003 },
  { id: 'ada', symbol: 'ADA', name: 'Cardano', base: 0.84, vol: 0.003 },
  { id: 'avax', symbol: 'AVAX', name: 'Avalanche', base: 38.2, vol: 0.0032 },
  { id: 'link', symbol: 'LINK', name: 'Chainlink', base: 22.4, vol: 0.003 },
  { id: 'dot', symbol: 'DOT', name: 'Polkadot', base: 7.65, vol: 0.003 },
  { id: 'atom', symbol: 'ATOM', name: 'Cosmos', base: 8.9, vol: 0.003 },
  { id: 'arb', symbol: 'ARB', name: 'Arbitrum', base: 0.98, vol: 0.0032 },
  { id: 'op', symbol: 'OP', name: 'Optimism', base: 2.12, vol: 0.0032 },
  { id: 'near', symbol: 'NEAR', name: 'NEAR Protocol', base: 5.6, vol: 0.003 },
  { id: 'uni', symbol: 'UNI', name: 'Uniswap', base: 13.1, vol: 0.003 },
  { id: 'aave', symbol: 'AAVE', name: 'Aave', base: 312, vol: 0.003 },
  { id: 'usdc', symbol: 'USDC', name: 'USD Coin', base: 1, vol: 0 },
  { id: 'doge', symbol: 'DOGE', name: 'Dogecoin', base: 0.392, vol: 0.0032 },
  { id: 'ltc', symbol: 'LTC', name: 'Litecoin', base: 104, vol: 0.0026 },
  { id: 'ton', symbol: 'TON', name: 'Toncoin', base: 5.9, vol: 0.003 },
  { id: 'sui', symbol: 'SUI', name: 'Sui', base: 4.12, vol: 0.0034 },
  { id: 'apt', symbol: 'APT', name: 'Aptos', base: 11.8, vol: 0.0032 },
] as const;

export type CoinId = (typeof COINS)[number]['id'];

export const CATEGORIES: {
  id: string;
  name: string;
  blurb: string;
  members: { asset: CoinId; relation: Relation; note: string }[];
}[] = [
  {
    id: 'eth-scaling',
    name: 'Ethereum scaling',
    blurb: 'Rollups that settle on Ethereum, the chains they compete with for users, and what they run on.',
    members: [
      { asset: 'arb', relation: 'same_industry', note: 'Optimistic rollup' },
      { asset: 'op', relation: 'same_industry', note: 'Optimistic rollup' },
      { asset: 'sol', relation: 'competitor', note: 'Single-chain L1' },
      { asset: 'avax', relation: 'competitor', note: 'Subnet L1' },
      { asset: 'eth', relation: 'supplier', note: 'Settlement and data' },
      { asset: 'link', relation: 'supplier', note: 'Price oracles' },
    ],
  },
  {
    id: 'fast-l1',
    name: 'High-throughput L1s',
    blurb: 'Chains that compete on throughput and fees, and the liquidity they depend on.',
    members: [
      { asset: 'sol', relation: 'same_industry', note: 'Parallel runtime' },
      { asset: 'sui', relation: 'same_industry', note: 'Object model, Move' },
      { asset: 'apt', relation: 'same_industry', note: 'Move, parallel exec' },
      { asset: 'near', relation: 'same_industry', note: 'Sharded L1' },
      { asset: 'avax', relation: 'competitor', note: 'Subnet L1' },
      { asset: 'ton', relation: 'competitor', note: 'Messenger distribution' },
      { asset: 'usdc', relation: 'supplier', note: 'Stablecoin liquidity' },
      { asset: 'link', relation: 'supplier', note: 'Price oracles' },
    ],
  },
  {
    id: 'defi',
    name: 'DeFi blue chips',
    blurb: 'The largest on-chain exchange and lending markets, and the inputs they cannot run without.',
    members: [
      { asset: 'uni', relation: 'same_industry', note: 'Spot exchange' },
      { asset: 'aave', relation: 'same_industry', note: 'Lending market' },
      { asset: 'avax', relation: 'competitor', note: 'Rival DeFi venue' },
      { asset: 'link', relation: 'supplier', note: 'Liquidation prices' },
      { asset: 'usdc', relation: 'supplier', note: 'Collateral, quote asset' },
      { asset: 'eth', relation: 'supplier', note: 'Home chain' },
    ],
  },
  {
    id: 'interop',
    name: 'Interoperability',
    blurb: 'Networks built to connect chains, the messaging layers that compete with them, and what flows across.',
    members: [
      { asset: 'dot', relation: 'same_industry', note: 'Shared security' },
      { asset: 'atom', relation: 'same_industry', note: 'IBC hub' },
      { asset: 'link', relation: 'competitor', note: 'Cross-chain messaging' },
      { asset: 'near', relation: 'competitor', note: 'Chain abstraction' },
      { asset: 'usdc', relation: 'supplier', note: 'Most-bridged asset' },
      { asset: 'eth', relation: 'supplier', note: 'Largest destination' },
    ],
  },
  {
    id: 'payments',
    name: 'Payments',
    blurb: 'Coins people send to each other, and the dollar rails they compete with.',
    members: [
      { asset: 'xrp', relation: 'same_industry', note: 'Cross-border settlement' },
      { asset: 'ltc', relation: 'same_industry', note: 'Low-fee transfers' },
      { asset: 'doge', relation: 'same_industry', note: 'Tipping, checkout' },
      { asset: 'usdc', relation: 'competitor', note: 'Dollar rails' },
      { asset: 'ton', relation: 'competitor', note: 'In-app payments' },
      { asset: 'btc', relation: 'supplier', note: 'Liquidity reference' },
    ],
  },
];
