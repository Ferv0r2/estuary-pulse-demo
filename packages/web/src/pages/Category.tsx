import type { CategoryBody, Relation } from '@pulse/worker/docs';
import { useCategory } from '../data/screens.ts';
import { href } from '../router.ts';
import { Change } from '../ui/Change.tsx';
import { CoinIcon } from '../ui/Coin.tsx';
import { ago, pct, price, RELATION_LABEL } from '../ui/format.ts';
import { ArrowLeft } from '../ui/icons.tsx';
import { Shimmer } from '../ui/Skeleton.tsx';
import { Sparkline } from '../ui/Sparkline.tsx';
import { DocMeta, Missing, OriginError, StaleBanner } from '../ui/States.tsx';

const GROUP_TITLE: Record<Relation, string> = { same_industry: 'Same industry', competitor: 'Competitors', supplier: 'Suppliers' };
const change = (q: CategoryBody['groups'][number]['members'][number]['quote']) => (q.status === 'ok' ? q.change24h : -Infinity);

export function Category({ id }: { id: string }) {
  const q = useCategory(id);
  if (q.isError) return <OriginError />;
  const r = q.data;
  if (r?.kind === 'missing' || r?.kind === 'retracted') return <Missing what="This category" />;
  if (!r) return <CategorySkeleton />;
  const body = r.doc.body;
  return (
    <>
      {r.kind === 'stale' && <StaleBanner storedAt={r.storedAt} />}
      <a className="back" href={href.home()}>
        <ArrowLeft size={16} /> Markets
      </a>
      <div className="page-head">
        <div>
          <span className="label">Category</span>
          <h1 className="title-xl">{body.name}</h1>
          <p className="muted cat-blurb">{body.blurb}</p>
        </div>
        <div className="cat-summary">
          <span className="muted small">Core 24h</span>
          <Change value={body.avgChange} />
          <DocMeta asOf={r.doc.asOf} version={r.doc.version} />
        </div>
      </div>

      <MoveBars body={body} />

      <div className="relation-grid" data-testid="relation-grid">
        {body.groups.map((g) => (
          <section key={g.relation} className={`card group-card group-${g.relation}`}>
            <div className="card-head">
              <h2 className="title">
                <span className={`rel-dot rel-${g.relation}`} />
                {GROUP_TITLE[g.relation]}
              </h2>
              <span className="muted small">{g.members.length}</span>
            </div>
            <ul className="member-list">
              {g.members.map((m) => (
                <li key={m.coin.id}>
                  <a className="member-row" href={href.asset(m.coin.id)}>
                    <CoinIcon coin={m.coin} size={32} />
                    <div className="member-id">
                      <span className="sym">{m.coin.symbol}</span>
                      <span className="tiny muted">{m.note}</span>
                    </div>
                    <div className="member-spark">
                      {m.quote.status === 'ok' && <Sparkline points={m.quote.spark} up={m.quote.change24h >= 0} height={28} width={90} />}
                    </div>
                    <div className="member-quote">
                      {m.quote.status === 'ok' ? (
                        <>
                          <span className="num small">{price(m.quote.price)}</span>
                          <Change value={m.quote.change24h} size="sm" />
                        </>
                      ) : (
                        <span className="chip chip-warn">No price</span>
                      )}
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {body.issues.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2 className="title">Issues in this category</h2>
          </div>
          <ul className="issue-list issue-list-row">
            {body.issues.map((i) => (
              <li key={i.id}>
                <a className="issue-link" href={href.issue(i.id)}>
                  <span className="issue-title">{i.title}</span>
                  <span className="tiny muted">{ago(i.publishedAt)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Every member's 24h move on one diverging axis, coloured by relation. */
function MoveBars({ body }: { body: CategoryBody }) {
  const rows = body.groups.flatMap((g) => g.members.map((m) => ({ ...m, relation: g.relation }))).sort((a, b) => change(b.quote) - change(a.quote));
  const max = Math.max(1, ...rows.map((r) => (r.quote.status === 'ok' ? Math.abs(r.quote.change24h) : 0)));
  return (
    <section className="card move-bars" data-testid="move-bars">
      {rows.map((r) => {
        const v = r.quote.status === 'ok' ? r.quote.change24h : null;
        const w = v === null ? 0 : (Math.abs(v) / max) * 50;
        return (
          <a key={r.coin.id} className="bar-row" href={href.asset(r.coin.id)}>
            <span className="bar-label">
              <CoinIcon coin={r.coin} size={20} /> {r.coin.symbol}
            </span>
            <span className="bar-track">
              <span className="bar-axis" />
              {v !== null && (
                <span className={`bar-fill ${v >= 0 ? 'is-up' : 'is-down'}`} style={v >= 0 ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} />
              )}
            </span>
            <span className={`bar-value num small ${v === null ? 'muted' : v >= 0 ? 'text-up' : 'text-down'}`}>{v === null ? 'no price' : pct(v)}</span>
            <span className={`rel-badge rel-${r.relation}`}>{RELATION_LABEL[r.relation]}</span>
          </a>
        );
      })}
    </section>
  );
}

const CategorySkeleton = () => (
  <div aria-hidden="true">
    <Shimmer w={80} h={14} style={{ marginBottom: 20 }} />
    <Shimmer w={320} h={34} />
    <Shimmer w={520} h={14} style={{ marginTop: 12, marginBottom: 28 }} />
    <div className="relation-grid">
      {[0, 1, 2].map((g) => (
        <div key={g} className="card">
          <Shimmer w={140} h={20} />
          {[0, 1, 2].map((i) => (
            <Shimmer key={i} h={40} r={10} style={{ marginTop: 16 }} />
          ))}
        </div>
      ))}
    </div>
  </div>
);
