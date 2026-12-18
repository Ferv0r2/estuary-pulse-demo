import type { AssetBody, CategoryBody, CoinRef, HomeBody, IssueBody, NewsRef, Quote, Relation } from '../docs.ts';
import type { Db } from '../db/open.ts';
import { HOUR } from '../world/clock.ts';
import { type PriceLookup, roundPct, roundPrice } from './quotes.ts';

export type BuildContext = { db: Db; asOf: string; prices: PriceLookup; emptyGeneration?: boolean };

/** A body, or the reason the generation came back empty. */
export type Built<B> = { body: B; empty: string | null };

const MOVERS = 8;

async function quotesFor(ctx: BuildContext, ids: string[]): Promise<Map<string, Quote>> {
  try {
    return await ctx.prices(ids);
  } catch {
    // The price service is down. Screens still publish, with prices marked unavailable.
    return new Map(ids.map((id) => [id, { status: 'unavailable' } as const]));
  }
}

async function coins(db: Db): Promise<Map<string, CoinRef & { stable: boolean }>> {
  const res = await db.query<{ id: string; symbol: string; name: string }>('SELECT id, symbol, name FROM assets ORDER BY id');
  return new Map(res.rows.map((r) => [r.id, { id: r.id, symbol: r.symbol, name: r.name, stable: r.symbol === 'USDC' }]));
}
const ref = (c: CoinRef): CoinRef => ({ id: c.id, symbol: c.symbol, name: c.name });

type NewsRow = { id: string; headline: string; publisher: string; published_at: Date; issue_id: string | null; asset_id: string };

/** News the judge accepted for each asset, newest first, with the issue it became (if published). */
async function acceptedNews(ctx: BuildContext, assetIds: string[] | null, sinceHours: number): Promise<NewsRow[]> {
  const res = await ctx.db.query<NewsRow>(
    `SELECT n.id, n.headline, n.publisher, n.published_at, m.asset_id,
            (SELECT i.id FROM issues i WHERE i.news_id = n.id AND i.status = 'passed') AS issue_id
       FROM news n JOIN mentions m ON m.news_id = n.id AND m.accepted
      WHERE n.published_at <= $1 AND n.published_at > $1::timestamptz - make_interval(hours => $2)
        AND ($3::text[] IS NULL OR m.asset_id = ANY($3))
      ORDER BY n.published_at DESC, n.id`,
    [ctx.asOf, sinceHours, assetIds],
  );
  return res.rows;
}

const newsRef = (r: NewsRow): NewsRef => ({
  id: r.id,
  headline: r.headline,
  publisher: r.publisher,
  publishedAt: r.published_at.toISOString(),
  issueId: r.issue_id,
});

async function issuesFor(ctx: BuildContext, assetIds: string[], limit: number) {
  const res = await ctx.db.query<{ id: string; title: string; published_at: Date }>(
    `SELECT i.id, i.title, n.published_at FROM issues i JOIN news n ON n.id = i.news_id
      WHERE i.status = 'passed' AND i.asset_ids && $1 AND n.published_at <= $2
      ORDER BY n.published_at DESC LIMIT $3`,
    [assetIds, ctx.asOf, limit],
  );
  return res.rows.map((r) => ({ id: r.id, title: r.title, publishedAt: r.published_at.toISOString() }));
}

/** The news behind a move: the accepted item published closest before the largest hourly move of the last 24h. */
function newsBehindMove(spark: number[], asOf: string, items: NewsRow[]): NewsRow | null {
  if (items.length === 0) return null;
  let best = 1;
  for (let i = 1; i < spark.length; i++) {
    if (Math.abs(spark[i]! / spark[i - 1]! - 1) > Math.abs(spark[best]! / spark[best - 1]! - 1)) best = i;
  }
  const moveAt = Date.parse(asOf) - (spark.length - 1 - best) * HOUR;
  const before = items.filter((n) => n.published_at.getTime() <= moveAt && n.published_at.getTime() > moveAt - 3 * HOUR);
  return before[0] ?? items[0]!;
}

export async function buildHome(ctx: BuildContext): Promise<Built<HomeBody>> {
  const all = await coins(ctx.db);
  const ids = [...all.values()].filter((c) => !c.stable).map((c) => c.id);
  const quotes = await quotesFor(ctx, ids);
  const news = await acceptedNews(ctx, ids, 24);
  const newsByAsset = (id: string) => news.filter((n) => n.asset_id === id);

  const priced = ids.filter((id) => quotes.get(id)?.status === 'ok');
  const ranked =
    priced.length > 0
      ? priced.sort((a, b) => {
          const qa = quotes.get(a) as Extract<Quote, { status: 'ok' }>;
          const qb = quotes.get(b) as Extract<Quote, { status: 'ok' }>;
          return Math.abs(qb.change24h) - Math.abs(qa.change24h) || a.localeCompare(b);
        })
      : // No prices at all: lead with the coins that have the newest news, so the news still shows.
        [...new Set(news.map((n) => n.asset_id))];

  const movers = ctx.emptyGeneration
    ? []
    : ranked.slice(0, MOVERS).map((id) => {
        const q = quotes.get(id) ?? { status: 'unavailable' as const };
        const items = newsByAsset(id);
        const pick = q.status === 'ok' ? newsBehindMove(q.spark, ctx.asOf, items) : (items[0] ?? null);
        return { coin: ref(all.get(id)!), quote: q, news: pick ? newsRef(pick) : null };
      });

  const cats = await ctx.db.query<{ id: string; name: string; members: string[]; core: string[] }>(
    `SELECT c.id, c.name,
            array_agg(m.asset_id ORDER BY m.position) AS members,
            array_agg(m.asset_id ORDER BY m.position) FILTER (WHERE m.relation = 'same_industry') AS core
       FROM categories c JOIN category_members m ON m.category_id = c.id
      GROUP BY c.id, c.name ORDER BY c.id`,
  );
  const catQuotes = await quotesFor(ctx, [...new Set(cats.rows.flatMap((c) => c.members))]);
  const categories = cats.rows
    .map((c) => {
      const changes = c.core.map((id) => catQuotes.get(id)).flatMap((q) => (q?.status === 'ok' ? [q.change24h] : []));
      const avg = changes.length ? roundPct(changes.reduce((a, b) => a + b, 0) / changes.length) : null;
      const leader = [...c.core].sort((a, b) => Math.abs(change(catQuotes.get(b))) - Math.abs(change(catQuotes.get(a))))[0]!;
      return { id: c.id, name: c.name, avgChange: avg, leader: ref(all.get(leader)!), members: c.members.map((id) => ref(all.get(id)!)) };
    })
    .sort((a, b) => Math.abs(b.avgChange ?? 0) - Math.abs(a.avgChange ?? 0) || a.id.localeCompare(b.id))
    .slice(0, 4);

  return { body: { movers, categories }, empty: movers.length === 0 ? 'generation returned no movers' : null };
}

const change = (q: Quote | undefined) => (q?.status === 'ok' ? q.change24h : 0);

export async function buildAsset(ctx: BuildContext, id: string): Promise<Built<AssetBody>> {
  const all = await coins(ctx.db);
  const coin = all.get(id)!;

  let series: AssetBody['series'] = null;
  try {
    await ctx.prices([id]); // the same service; if it is down, there is no chart either
    const res = await ctx.db.query<{ ts: Date; price: number }>(
      `SELECT ts, price FROM prices WHERE asset_id = $1 AND ts <= $2 AND ts > $2::timestamptz - interval '7 days' ORDER BY ts`,
      [id, ctx.asOf],
    );
    series = res.rows.map((r) => ({ t: r.ts.toISOString(), p: roundPrice(r.price) }));
  } catch {
    series = null;
  }

  const items = await acceptedNews(ctx, [id], 7 * 24);
  const news = items.map((n) => {
    const t = n.published_at.getTime();
    const before = series?.filter((p) => Date.parse(p.t) <= t).at(-1);
    const after = series?.filter((p) => Date.parse(p.t) <= Math.min(t + 6 * HOUR, Date.parse(ctx.asOf))).at(-1);
    return { ...newsRef(n), move: before && after ? roundPct((after.p / before.p - 1) * 100) : null };
  });

  // A category's relation is to the category's core, so restate it from this asset's side:
  // SOL is a competitor inside "Ethereum scaling", which makes ARB its competitor, not its peer.
  const rel = await ctx.db.query<{ asset_id: string; relation: Relation; mine: Relation; category_id: string; category_name: string }>(
    `SELECT m.asset_id, m.relation, mine.relation AS mine, m.category_id, c.name AS category_name
       FROM category_members mine
       JOIN category_members m ON m.category_id = mine.category_id AND m.asset_id <> mine.asset_id
       JOIN categories c ON c.id = m.category_id
      WHERE mine.asset_id = $1
      ORDER BY (mine.relation = 'same_industry') DESC, m.category_id, m.position`,
    [id],
  );
  const seen = new Set<string>();
  const relatedRows = rel.rows.flatMap((r) => {
    const relation = relativeRelation(r.mine, r.relation);
    if (!relation || seen.has(r.asset_id)) return [];
    seen.add(r.asset_id);
    return [{ ...r, relation }];
  });
  const relQuotes = await quotesFor(ctx, [id, ...relatedRows.map((r) => r.asset_id)]);
  const related = relatedRows.map((r) => {
    const q = relQuotes.get(r.asset_id);
    return {
      coin: ref(all.get(r.asset_id)!),
      relation: r.relation,
      categoryId: r.category_id,
      categoryName: r.category_name,
      change24h: q?.status === 'ok' ? q.change24h : null,
    };
  });

  const cats = await ctx.db.query<{ id: string; name: string }>(
    `SELECT c.id, c.name FROM categories c JOIN category_members m ON m.category_id = c.id WHERE m.asset_id = $1 ORDER BY (m.relation = 'same_industry') DESC, c.id`,
    [id],
  );

  return {
    body: {
      coin: ref(coin),
      quote: relQuotes.get(id) ?? { status: 'unavailable' },
      series,
      news,
      related,
      issues: await issuesFor(ctx, [id], 6),
      categories: cats.rows,
    },
    empty: null,
  };
}

export async function buildCategory(ctx: BuildContext, id: string): Promise<Built<CategoryBody>> {
  const all = await coins(ctx.db);
  const cat = (await ctx.db.query<{ name: string; blurb: string }>('SELECT name, blurb FROM categories WHERE id = $1', [id])).rows[0]!;
  const members = (
    await ctx.db.query<{ asset_id: string; relation: Relation; note: string }>(
      'SELECT asset_id, relation, note FROM category_members WHERE category_id = $1 ORDER BY position',
      [id],
    )
  ).rows;
  const quotes = await quotesFor(ctx, members.map((m) => m.asset_id));
  const order: Relation[] = ['same_industry', 'competitor', 'supplier'];
  const groups = order
    .map((relation) => ({
      relation,
      members: members
        .filter((m) => m.relation === relation)
        .map((m) => ({ coin: ref(all.get(m.asset_id)!), note: m.note, quote: quotes.get(m.asset_id) ?? ({ status: 'unavailable' } as const) })),
    }))
    .filter((g) => g.members.length > 0);
  const core = groups[0]!.members.flatMap((m) => (m.quote.status === 'ok' ? [m.quote.change24h] : []));
  return {
    body: {
      id,
      name: cat.name,
      blurb: cat.blurb,
      avgChange: core.length ? roundPct(core.reduce((a, b) => a + b, 0) / core.length) : null,
      groups,
      issues: await issuesFor(ctx, members.map((m) => m.asset_id), 5),
    },
    empty: null,
  };
}

export async function buildIssue(ctx: BuildContext, id: string): Promise<Built<IssueBody>> {
  const all = await coins(ctx.db);
  const row = (
    await ctx.db.query<{
      id: string; title: string; sentences: string[]; translation: string[]; quote: string; asset_ids: string[];
      news_id: string; headline: string; publisher: string; published_at: Date; body: string;
    }>(
      `SELECT i.id, i.title, i.sentences, i.translation, i.quote, i.asset_ids,
              n.id AS news_id, n.headline, n.publisher, n.published_at, n.body
         FROM issues i JOIN news n ON n.id = i.news_id WHERE i.id = $1`,
      [id],
    )
  ).rows[0]!;
  return {
    body: {
      id: row.id,
      title: row.title,
      sentences: row.sentences,
      translation: { lang: 'es', sentences: row.translation },
      quote: row.quote,
      source: {
        id: row.news_id,
        headline: row.headline,
        publisher: row.publisher,
        publishedAt: row.published_at.toISOString(),
        issueId: row.id,
        body: row.body,
      },
      assets: row.asset_ids.map((a) => ref(all.get(a)!)),
    },
    empty: null,
  };
}

export async function buildScreen(ctx: BuildContext, key: string): Promise<Built<unknown>> {
  const [kind, id] = key.split(':') as [string, string | undefined];
  if (kind === 'home') return buildHome(ctx);
  if (kind === 'asset') return buildAsset(ctx, id!);
  if (kind === 'category') return buildCategory(ctx, id!);
  if (kind === 'issue') return buildIssue(ctx, id!);
  throw new Error(`Unknown screen ${key}`);
}

/** How `other` relates to `self`, given both members' relations to the same category. Null when the pair has no useful link. */
export function relativeRelation(self: Relation, other: Relation): Relation | null {
  if (other === 'supplier') return self === 'supplier' ? null : 'supplier';
  if (self === 'supplier') return null;
  return self === 'same_industry' && other === 'same_industry' ? 'same_industry' : 'competitor';
}
