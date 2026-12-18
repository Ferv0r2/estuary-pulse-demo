import type { CoinRef } from '@pulse/worker/docs';

// Coin logos from CoinMarketCap's image CDN, downloaded once and bundled.
const logos = import.meta.glob<string>('../assets/coins/*.png', { eager: true, import: 'default' });
const logoFor = (symbol: string) => logos[`../assets/coins/${symbol}.png`];

export function CoinIcon({ coin, size = 32 }: { coin: Pick<CoinRef, 'symbol'>; size?: number }) {
  const src = logoFor(coin.symbol);
  return src ? (
    <img className="coin-icon" src={src} width={size} height={size} alt="" />
  ) : (
    <span className="coin-icon coin-icon-fallback" style={{ width: size, height: size }}>
      {coin.symbol.slice(0, 2)}
    </span>
  );
}

export function CoinStack({ coins, size = 26, max = 5 }: { coins: Pick<CoinRef, 'symbol' | 'id'>[]; size?: number; max?: number }) {
  return (
    <span className="coin-stack">
      {coins.slice(0, max).map((c) => (
        <CoinIcon key={c.id} coin={c} size={size} />
      ))}
      {coins.length > max && <span className="coin-stack-more">+{coins.length - max}</span>}
    </span>
  );
}
