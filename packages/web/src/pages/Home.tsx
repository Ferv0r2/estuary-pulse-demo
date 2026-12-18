import type { HomeBody } from '@pulse/worker/docs';
import { useHome } from '../data/screens.ts';
import { href } from '../router.ts';
import { Change } from '../ui/Change.tsx';
import { CoinIcon, CoinStack } from '../ui/Coin.tsx';
import { ago, price } from '../ui/format.ts';
import { ArrowRight } from '../ui/icons.tsx';
import { Shimmer } from '../ui/Skeleton.tsx';
import { Sparkline } from '../ui/Sparkline.tsx';
import { DocMeta, Missing, OriginError, StaleBanner } from '../ui/States.tsx';
import { Publisher } from '../ui/Publisher.tsx';

export function Home() {
  const q = useHome();
  if (q.isError) return <OriginError />;
  const r = q.data;
  if (r?.kind === 'missing' || r?.kind === 'retracted') return <Missing what="Home" />;
  const doc = r?.doc;

  return (
    <>
      {r?.kind === 'stale' && <StaleBanner storedAt={r.storedAt} />}
      <div className="page-head">
        <div>
          <h1 className="title-xl">Moving first</h1>
          <p className="muted">Largest 24h moves, with the news behind each one</p>
        </div>
        {doc && <DocMeta asOf={doc.asOf} version={doc.version} />}
      </div>

      <div className="movers-grid" data-testid="movers">
        {doc ? doc.body.movers.map((m) => <MoverCard key={m.coin.id} mover={m} />) : Array.from({ length: 8 }, (_, i) => <MoverSkeleton key={i} />)}
      </div>

      <div className="section-head">
        <h2 className="title">Trending categories</h2>
        <span className="muted small">Average 24h move of each theme's core coins</span>
      </div>
      <div className="cats-grid">
        {doc ? doc.body.categories.map((c) => <CategoryCard key={c.id} cat={c} />) : Array.from({ length: 4 }, (_, i) => <CatSkeleton key={i} />)}
      </div>
    </>
  );
}

function MoverCard({ mover }: { mover: HomeBody['movers'][number] }) {
  const { coin, quote, news } = mover;
  const ok = quote.status === 'ok';
  return (
    <a className="card card-link mover" href={href.asset(coin.id)} data-testid={`mover-${coin.id}`}>
      <div className="mover-head">
        <CoinIcon coin={coin} size={36} />
        <div className="mover-id">
          <span className="sym">{coin.symbol}</span>
          <span className="muted small">{coin.name}</span>
        </div>
        {ok ? <Change value={quote.change24h} /> : <span className="chip chip-warn">No price</span>}
      </div>
      <div className="mover-price num">{ok ? price(quote.price) : '—'}</div>
      <div className="mover-spark">
        {ok ? <Sparkline points={quote.spark} up={quote.change24h >= 0} height={56} /> : <div className="spark-empty small muted">Price feed unavailable</div>}
      </div>
      {news ? (
        <div className="mover-news">
          <div className="news-meta tiny">
            <Publisher name={news.publisher} /> <span className="dot-sep" /> {ago(news.publishedAt)}
          </div>
          <p className="news-headline">{news.headline}</p>
        </div>
      ) : (
        <div className="mover-news muted small">No news in the last 24h</div>
      )}
    </a>
  );
}

function CategoryCard({ cat }: { cat: HomeBody['categories'][number] }) {
  return (
    <a className="card card-link cat-card" href={href.category(cat.id)} data-testid={`cat-${cat.id}`}>
      <div className="cat-top">
        <span className="cat-name">{cat.name}</span>
        <Change value={cat.avgChange} />
      </div>
      <CoinStack coins={cat.members} size={28} max={6} />
      <div className="cat-foot small muted">
        Led by <span className="text">{cat.leader.symbol}</span>
        <span className="cat-go">
          {cat.members.length} coins <ArrowRight size={14} />
        </span>
      </div>
    </a>
  );
}

const MoverSkeleton = () => (
  <div className="card mover" aria-hidden="true">
    <div className="mover-head">
      <Shimmer w={36} h={36} r={18} />
      <div className="mover-id">
        <Shimmer w={54} h={14} />
        <Shimmer w={80} h={12} />
      </div>
      <Shimmer w={64} h={24} r={12} />
    </div>
    <Shimmer w={120} h={26} />
    <Shimmer h={56} r={10} />
    <div className="mover-news">
      <Shimmer w={140} h={11} />
      <Shimmer h={13} />
      <Shimmer w="70%" h={13} />
    </div>
  </div>
);

const CatSkeleton = () => (
  <div className="card cat-card" aria-hidden="true">
    <div className="cat-top">
      <Shimmer w={150} h={16} />
      <Shimmer w={60} h={24} r={12} />
    </div>
    <Shimmer w={160} h={28} r={14} />
    <Shimmer w={110} h={12} />
  </div>
);
