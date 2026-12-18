import { useState } from 'react';
import type { AssetBody } from '@pulse/worker/docs';
import { useAsset } from '../data/screens.ts';
import { href } from '../router.ts';
import { Change } from '../ui/Change.tsx';
import { CoinIcon } from '../ui/Coin.tsx';
import { ago, dayTime, price, RELATION_LABEL } from '../ui/format.ts';
import { ArrowLeft, ArrowRight } from '../ui/icons.tsx';
import { PriceChart, type Marker } from '../ui/PriceChart.tsx';
import { Shimmer } from '../ui/Skeleton.tsx';
import { DocMeta, Missing, OriginError, StaleBanner } from '../ui/States.tsx';
import { Publisher } from '../ui/Publisher.tsx';

export function Asset({ id }: { id: string }) {
  const q = useAsset(id);
  if (q.isError) return <OriginError />;
  const r = q.data;
  if (r?.kind === 'missing' || r?.kind === 'retracted') return <Missing what="This asset" />;
  if (!r) return <AssetSkeleton />;
  return (
    <>
      {r.kind === 'stale' && <StaleBanner storedAt={r.storedAt} />}
      <AssetView body={r.doc.body} asOf={r.doc.asOf} version={r.doc.version} />
    </>
  );
}

function AssetView({ body, asOf, version }: { body: AssetBody; asOf: string; version: number }) {
  const { coin, quote } = body;
  const chronological = [...body.news].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  const markers: Marker[] = chronological.map((n, i) => ({ id: n.id, at: n.publishedAt, label: i + 1, headline: n.headline, publisher: n.publisher, move: n.move }));
  const [active, setActive] = useState<string | null>(markers.at(-1)?.id ?? null);
  const [pointing, setPointing] = useState(false);
  const point = (id: string | null) => {
    setActive(id ?? active);
    setPointing(id !== null);
  };

  return (
    <>
      <a className="back" href={href.home()}>
        <ArrowLeft size={16} /> Markets
      </a>
      <div className="asset-head">
        <CoinIcon coin={coin} size={56} />
        <div className="asset-id">
          <h1 className="title-xl">
            {coin.name} <span className="sym-chip">{coin.symbol}</span>
          </h1>
          <div className="chips">
            {body.categories.map((c) => (
              <a key={c.id} className="chip chip-link" href={href.category(c.id)}>
                {c.name}
              </a>
            ))}
          </div>
        </div>
        <div className="asset-price">
          {quote.status === 'ok' ? (
            <>
              <span className="price-xl num">{price(quote.price)}</span>
              <span className="asset-change">
                <Change value={quote.change24h} /> <span className="muted small">24h</span>
              </span>
            </>
          ) : (
            <>
              <span className="price-xl num muted">—</span>
              <span className="chip chip-warn">Price unavailable</span>
            </>
          )}
          <DocMeta asOf={asOf} version={version} />
        </div>
      </div>

      <div className="asset-grid">
        <section className="card chart-card" data-testid="chart-card">
          <div className="card-head">
            <h2 className="title">Price and news</h2>
            <span className="muted small">7 days · hourly · pins mark when news broke</span>
          </div>
          {body.series && body.series.length > 1 ? (
            <div onMouseLeave={() => setPointing(false)}>
              <PriceChart series={body.series} markers={markers} active={active} onActive={point} showCard={pointing} />
            </div>
          ) : (
            <div className="chart-empty muted">The price feed did not answer for this run. The news below is still current.</div>
          )}
          <ol className="marker-list">
            {[...markers].reverse().map((m) => {
              const n = body.news.find((x) => x.id === m.id)!;
              return (
                <li key={m.id} className={`marker-row ${m.id === active ? 'is-active' : ''}`} onMouseEnter={() => point(m.id)} onMouseLeave={() => setPointing(false)} data-testid={`marker-${m.id}`}>
                  <span className="pin-num">{m.label}</span>
                  <div className="marker-text">
                    <p className="news-headline">{m.headline}</p>
                    <span className="tiny muted">
                      <Publisher name={m.publisher} /> <span className="dot-sep" /> {dayTime(m.at)}
                    </span>
                  </div>
                  <Change value={m.move} size="sm" />
                  {n.issueId ? (
                    <a className="link-btn small" href={href.issue(n.issueId)}>
                      Issue <ArrowRight size={14} />
                    </a>
                  ) : (
                    <span className="link-btn small is-placeholder" />
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="side-col">
          <RangeCard body={body} />
          <section className="card">
            <div className="card-head">
              <h2 className="title">Issues</h2>
              <span className="muted small">{body.issues.length}</span>
            </div>
            {body.issues.length === 0 && <p className="muted small">No issues published for {coin.symbol}.</p>}
            <ul className="issue-list">
              {body.issues.map((i) => (
                <li key={i.id}>
                  <a className="issue-link" href={href.issue(i.id)} data-testid={`issue-link-${i.id}`}>
                    <span className="issue-title">{i.title}</span>
                    <span className="tiny muted">{ago(i.publishedAt)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <section className="card related-card">
        <div className="card-head">
          <h2 className="title">Related</h2>
          <span className="muted small">From the categories {coin.symbol} belongs to</span>
        </div>
        <div className="related-strip" data-testid="related">
          {body.related.map((r) => (
            <a key={r.coin.id} className="related-item" href={href.asset(r.coin.id)}>
              <div className="related-top">
                <CoinIcon coin={r.coin} size={28} />
                <span className="sym">{r.coin.symbol}</span>
                {r.change24h === null ? <span className="chip chip-warn chip-sm" title="The price feed has no recent data for this coin">No price</span> : <Change value={r.change24h} size="sm" />}
              </div>
              <span className={`rel-badge rel-${r.relation}`}>{RELATION_LABEL[r.relation]}</span>
              <span className="tiny muted">{r.categoryName}</span>
            </a>
          ))}
        </div>
      </section>
    </>
  );
}

function RangeCard({ body }: { body: AssetBody }) {
  const s = body.series;
  if (!s || s.length < 2) return null;
  const ps = s.map((p) => p.p);
  const first = ps[0]!;
  const last = ps.at(-1)!;
  const hi = Math.max(...ps);
  const lo = Math.min(...ps);
  const pos = hi === lo ? 50 : ((last - lo) / (hi - lo)) * 100;
  return (
    <section className="card range-card">
      <div className="card-head">
        <h2 className="title">7 days</h2>
        <Change value={Math.round((last / first - 1) * 1000) / 10} />
      </div>
      <div className="range-bar">
        <span className="range-fill" />
        <span className="range-now" style={{ left: `${pos}%` }} />
      </div>
      <div className="range-ends small">
        <span>
          <span className="muted">Low </span>
          <span className="num">{price(lo)}</span>
        </span>
        <span>
          <span className="muted">High </span>
          <span className="num">{price(hi)}</span>
        </span>
      </div>
      <div className="range-facts">
        <div>
          <span className="stat-value num">{body.news.length}</span>
          <span className="tiny muted">news pins</span>
        </div>
        <div>
          <span className="stat-value num">{body.related.length}</span>
          <span className="tiny muted">related coins</span>
        </div>
        <div>
          <span className="stat-value num">{body.issues.length}</span>
          <span className="tiny muted">issues</span>
        </div>
      </div>
    </section>
  );
}

const AssetSkeleton = () => (
  <div aria-hidden="true">
    <Shimmer w={80} h={14} style={{ marginBottom: 20 }} />
    <div className="asset-head">
      <Shimmer w={56} h={56} r={28} />
      <div className="asset-id">
        <Shimmer w={260} h={30} />
        <Shimmer w={200} h={22} r={11} />
      </div>
      <div className="asset-price">
        <Shimmer w={180} h={36} />
        <Shimmer w={90} h={20} />
      </div>
    </div>
    <div className="asset-grid">
      <div className="card chart-card">
        <Shimmer w={160} h={20} />
        <Shimmer h={300} r={12} style={{ marginTop: 20 }} />
      </div>
      <div className="card">
        <Shimmer w={90} h={20} />
        {[0, 1, 2, 3].map((i) => (
          <Shimmer key={i} h={44} r={10} style={{ marginTop: 14 }} />
        ))}
      </div>
    </div>
  </div>
);
