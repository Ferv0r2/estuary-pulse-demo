import { checkQuote } from './checks/quote-check.ts';
import { gateSentences } from './checks/sentence-gate.ts';
import type { Faults, Finding, LogEntry, RunTrace, StageStat } from './docs.ts';
import type { Db } from './db/open.ts';
import { publish } from './db/publish.ts';
import { type Change, affectedScreens, describeChange, screenOrder, type ScreenGraph } from './invalidation.ts';
import { type Draft, draftIssue, plant } from './llm/draft.ts';
import { DEFAULT_THRESHOLD, judgeMention } from './llm/judge.ts';
import { type Built, buildScreen } from './screens/build.ts';
import { failedPriceLookup, roundPrice, sqlPriceLookup } from './screens/quotes.ts';
import { HOUR, NOW } from './world/clock.ts';
import { CATEGORIES, COINS } from './world/coins.ts';
import { NEWS } from './world/news.ts';
import { worldPrices } from './world/prices.ts';

export type RunSpec = {
  runId: string;
  label: string;
  asOf: string;
  /** Ingest news and prices published after this time. Null: no ingest (a publish-only retry). */
  since: string | null;
  scope: 'all' | 'changed' | { screens: string[] };
  faults: Faults;
  startedAt: string;
  finishedAt: string;
  retract?: { issueId: string; reason: string }[];
  /** Publish these exact documents again instead of building (a retry after a lost acknowledgement). */
  republish?: Map<string, Built<unknown>>;
  threshold?: number;
};

export type RunResult = { trace: RunTrace; built: Map<string, Built<unknown>> };

export async function seedReferenceData(db: Db) {
  for (const c of COINS) await db.query('INSERT INTO assets (id, symbol, name) VALUES ($1, $2, $3)', [c.id, c.symbol, c.name]);
  for (const cat of CATEGORIES) {
    await db.query('INSERT INTO categories (id, name, blurb) VALUES ($1, $2, $3)', [cat.id, cat.name, cat.blurb]);
    for (const [i, m] of cat.members.entries()) {
      await db.query('INSERT INTO category_members (category_id, asset_id, relation, note, position) VALUES ($1, $2, $3, $4, $5)', [
        cat.id, m.asset, m.relation, m.note, i,
      ]);
    }
  }
}

async function latestPrices(db: Db, at: string) {
  const res = await db.query<{ asset_id: string; price: number }>(
    `SELECT DISTINCT ON (asset_id) asset_id, price FROM prices WHERE ts <= $1 ORDER BY asset_id, ts DESC`,
    [at],
  );
  return new Map(res.rows.map((r) => [r.asset_id, roundPrice(r.price)]));
}

async function priceAt(db: Db, asset: string, at: number): Promise<number | null> {
  const res = await db.query<{ price: number }>('SELECT price FROM prices WHERE asset_id = $1 AND ts <= $2 ORDER BY ts DESC LIMIT 1', [
    asset, new Date(at).toISOString(),
  ]);
  return res.rows[0]?.price ?? null;
}

export async function allScreenKeys(db: Db): Promise<string[]> {
  const assets = await db.query<{ id: string }>('SELECT id FROM assets');
  const cats = await db.query<{ id: string }>('SELECT id FROM categories');
  const issues = await db.query<{ id: string }>("SELECT id FROM issues WHERE status = 'passed'");
  return ['home', ...assets.rows.map((r) => `asset:${r.id}`), ...cats.rows.map((r) => `category:${r.id}`), ...issues.rows.map((r) => `issue:${r.id}`)].sort(
    screenOrder,
  );
}

async function screenGraph(db: Db): Promise<ScreenGraph> {
  const members = await db.query<{ category_id: string; asset_id: string }>('SELECT category_id, asset_id FROM category_members');
  const categories = new Map<string, string[]>();
  for (const m of members.rows) categories.set(m.category_id, [...(categories.get(m.category_id) ?? []), m.asset_id]);
  const issues = await db.query<{ id: string; asset_ids: string[] }>("SELECT id, asset_ids FROM issues WHERE status = 'passed'");
  return { categories, issues: new Map(issues.rows.map((r) => [r.id, r.asset_ids])) };
}

export async function runPipeline(db: Db, spec: RunSpec, log: LogEntry[]): Promise<RunResult> {
  const { asOf, runId, faults } = spec;
  const threshold = spec.threshold ?? DEFAULT_THRESHOLD;
  const asOfMs = Date.parse(asOf);
  const changes: Change[] = [];
  const findings: Finding[] = [];
  const notes: string[] = [];
  const stages: StageStat[] = [];
  const addLog = (screenKey: string, outcome: LogEntry['outcome'], detail: string) =>
    log.push({ seq: log.length + 1, runId, screenKey, asOf, outcome, detail });

  // ---- ingest: news, coin mentions, prices
  const ingested: { id: string; body: string; publishedAt: number; accepted: { asset: string; confidence: number }[] }[] = [];
  if (spec.since !== null) {
    const sinceMs = Date.parse(spec.since);
    const fresh = NEWS.filter((n) => NOW - n.at * HOUR > sinceMs && NOW - n.at * HOUR <= asOfMs).sort((a, b) => b.at - a.at);
    for (const n of fresh) {
      const publishedAt = NOW - n.at * HOUR;
      await db.query('INSERT INTO news (id, publisher, headline, body, published_at) VALUES ($1, $2, $3, $4, $5)', [
        n.id, n.publisher, n.headline, n.body, new Date(publishedAt).toISOString(),
      ]);
      const accepted: { asset: string; confidence: number }[] = [];
      for (const coin of COINS) {
        const confidence = judgeMention(`${n.headline}. ${n.body}`, coin);
        if (confidence === null) continue;
        const ok = confidence >= threshold;
        await db.query('INSERT INTO mentions (news_id, asset_id, confidence, accepted) VALUES ($1, $2, $3, $4)', [n.id, coin.id, confidence, ok]);
        if (ok) accepted.push({ asset: coin.id, confidence });
      }
      accepted.sort((a, b) => b.confidence - a.confidence);
      ingested.push({ id: n.id, body: n.body, publishedAt, accepted });
      changes.push({ kind: 'news', newsId: n.id, assets: accepted.map((a) => a.asset) });
    }

    if (faults.priceFeedDown) {
      notes.push('Price feed timed out after 3000 ms. Screens publish with prices marked unavailable.');
    } else {
      const before = await latestPrices(db, spec.since);
      for (const p of worldPrices()) {
        if (p.ts > sinceMs && p.ts <= asOfMs) {
          await db.query('INSERT INTO prices (asset_id, ts, price) VALUES ($1, $2, $3)', [p.asset, new Date(p.ts).toISOString(), p.price]);
        }
      }
      const after = await latestPrices(db, asOf);
      for (const [asset, price] of after) if (before.get(asset) !== price) changes.push({ kind: 'price', asset });
    }
    stages.push({ stage: 'ingest', in: fresh.length, out: ingested.length, blocked: 0 });
  }

  // ---- draft (mock LLM), with planted faults
  const raw: Draft[] = [];
  for (const n of ingested) {
    const primary = n.accepted[0];
    if (!primary) continue;
    const hours = Math.max(1, Math.min(6, Math.floor((asOfMs - n.publishedAt) / HOUR)));
    const before = await priceAt(db, primary.asset, n.publishedAt);
    const after = await priceAt(db, primary.asset, Math.min(n.publishedAt + hours * HOUR, asOfMs));
    const coin = COINS.find((c) => c.id === primary.asset)!;
    if (before === null || after === null || faults.priceFeedDown) {
      if (NEWS.find((x) => x.id === n.id)?.issue) notes.push(`Draft for ${n.id} deferred: no price to describe the move.`);
      continue;
    }
    const d = draftIssue(n.id, n.body, { symbol: coin.symbol, pct: (after / before - 1) * 100, hours });
    if (d) raw.push(d);
  }
  const drafts = plant(raw, faults);
  if (spec.since !== null) stages.push({ stage: 'draft', in: ingested.length, out: drafts.length, blocked: 0 });

  // ---- quote check, then sentence gate
  const passed: Draft[] = [];
  let quoteBlocked = 0;
  let gateBlocked = 0;
  const afterQuote: Draft[] = [];
  for (const d of drafts) {
    const source = ingested.find((n) => n.id === d.newsId)!.body;
    const f = checkQuote(d.issueId, d.quote, source);
    if (f) {
      findings.push(f);
      quoteBlocked++;
      await storeIssue(db, d, ingested, 'blocked', [f], asOf);
      addLog(`issue:${d.issueId}`, 'blocked', `quote check: ${f.message}`);
    } else afterQuote.push(d);
  }
  for (const d of afterQuote) {
    const fs = gateSentences(d);
    if (fs.length) {
      findings.push(...fs);
      gateBlocked++;
      await storeIssue(db, d, ingested, 'blocked', fs, asOf);
      addLog(`issue:${d.issueId}`, 'blocked', `sentence gate: ${fs.map((f) => f.rule).join(', ')}`);
    } else {
      passed.push(d);
      await storeIssue(db, d, ingested, 'passed', [], asOf);
      const assets = ingested.find((n) => n.id === d.newsId)!.accepted.map((a) => a.asset);
      changes.push({ kind: 'issue', issueId: d.issueId, assets });
    }
  }
  if (spec.since !== null) {
    stages.push({ stage: 'quote', in: drafts.length, out: afterQuote.length, blocked: quoteBlocked });
    stages.push({ stage: 'gate', in: afterQuote.length, out: passed.length, blocked: gateBlocked });
  }

  // ---- retractions
  for (const r of spec.retract ?? []) {
    const res = await db.query<{ asset_ids: string[] }>("UPDATE issues SET status = 'retracted' WHERE id = $1 RETURNING asset_ids", [r.issueId]);
    await db.query('UPDATE screen_pointers SET retracted_at = $2 WHERE screen_key = $1', [`issue:${r.issueId}`, spec.finishedAt]);
    addLog(`issue:${r.issueId}`, 'retracted', r.reason);
    changes.push({ kind: 'issue', issueId: r.issueId, assets: res.rows[0]?.asset_ids ?? [] });
  }

  // ---- publish
  const graph = await screenGraph(db);
  const live = new Set(await allScreenKeys(db));
  let screens: string[];
  let legacy: string[];
  if (spec.scope === 'all') screens = legacy = [...live];
  else if (spec.scope === 'changed') {
    screens = affectedScreens(changes, graph, 'scoped').filter((k) => live.has(k));
    legacy = affectedScreens(changes, graph, 'legacy').filter((k) => live.has(k));
  } else screens = legacy = spec.scope.screens;

  const ctx = { db, asOf, prices: faults.priceFeedDown ? failedPriceLookup : sqlPriceLookup(db, asOf), emptyGeneration: faults.emptyGeneration };
  const built = new Map<string, Built<unknown>>();
  let published = 0;
  for (const key of screens) {
    const b = spec.republish?.get(key) ?? (await buildScreen(ctx, key));
    built.set(key, b);
    const out = await publish(db, { screenKey: key, body: b.body, asOf, runId, at: spec.finishedAt, empty: b.empty });
    if (out.outcome === 'published') {
      published++;
      addLog(key, 'published', out.previousVersion ? `pointer v${out.previousVersion} -> v${out.version}` : `pointer -> v${out.version}`);
    } else if (out.outcome === 'skipped_identical') addLog(key, 'skipped_identical', `same content as v${out.version}, no new publish record`);
    else if (out.outcome === 'rejected_stale') addLog(key, 'rejected_stale', `as-of ${hhmm(out.attemptedAsOf)} is older than the published ${hhmm(out.currentAsOf)}`);
    else addLog(key, 'kept_previous', `${out.reason}; v${out.version} stays`);
  }
  stages.push({ stage: 'publish', in: screens.length, out: published, blocked: 0 });

  return {
    trace: {
      runId,
      label: spec.label,
      asOf,
      startedAt: spec.startedAt,
      finishedAt: spec.finishedAt,
      stages,
      findings,
      regenerated: screens,
      legacyRegenerated: legacy,
      changes: changes.map(describeChange),
      notes,
    },
    built,
  };
}

const hhmm = (iso: string) => iso.slice(11, 16);

async function storeIssue(db: Db, d: Draft, ingested: { id: string; accepted: { asset: string }[] }[], status: 'passed' | 'blocked', findings: Finding[], asOf: string) {
  const assets = ingested.find((n) => n.id === d.newsId)!.accepted.map((a) => a.asset);
  await db.query(
    `INSERT INTO issues (id, news_id, title, sentences, translation, quote, asset_ids, status, findings, drafted_at)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9::jsonb, $10)`,
    [d.issueId, d.newsId, d.title, JSON.stringify(d.sentences), JSON.stringify(d.translation), d.quote, assets, status, JSON.stringify(findings), asOf],
  );
}
