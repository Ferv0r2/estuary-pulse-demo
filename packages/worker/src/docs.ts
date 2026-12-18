// The published screen documents. The worker writes them, the API serves them,
// the web app renders them. Nothing else crosses a package boundary.

export type Relation = 'same_industry' | 'competitor' | 'supplier';

export type CoinRef = { id: string; symbol: string; name: string };

/** A price lookup can fail. The screen still publishes, with the news intact. */
export type Quote =
  | { status: 'ok'; price: number; change24h: number; spark: number[] }
  | { status: 'unavailable' };

export type NewsRef = {
  id: string;
  headline: string;
  publisher: string;
  publishedAt: string;
  issueId: string | null;
};

export type HomeBody = {
  movers: { coin: CoinRef; quote: Quote; news: NewsRef | null }[];
  categories: { id: string; name: string; avgChange: number | null; leader: CoinRef; members: CoinRef[] }[];
};

export type AssetBody = {
  coin: CoinRef;
  quote: Quote;
  /** Hourly closes over 7 days. Null when the price lookup failed. */
  series: { t: string; p: number }[] | null;
  news: (NewsRef & { move: number | null })[];
  related: { coin: CoinRef; relation: Relation; categoryId: string; categoryName: string; change24h: number | null }[];
  issues: { id: string; title: string; publishedAt: string }[];
  categories: { id: string; name: string }[];
};

export type CategoryBody = {
  id: string;
  name: string;
  blurb: string;
  avgChange: number | null;
  groups: { relation: Relation; members: { coin: CoinRef; note: string; quote: Quote }[] }[];
  issues: { id: string; title: string; publishedAt: string }[];
};

/** Issue screens carry no prices: a price tick must not regenerate them. */
export type IssueBody = {
  id: string;
  title: string;
  sentences: string[];
  translation: { lang: 'es'; sentences: string[] };
  quote: string;
  source: NewsRef & { body: string };
  assets: CoinRef[];
};

export type ScreenBodies = {
  home: HomeBody;
  asset: AssetBody;
  category: CategoryBody;
  issue: IssueBody;
};
export type ScreenKind = keyof ScreenBodies;

export type ScreenKey = 'home' | `asset:${string}` | `category:${string}` | `issue:${string}`;

/** What the read API returns for a published screen. */
export type PublishedDoc<B = unknown> = {
  screenKey: string;
  version: number;
  asOf: string;
  publishedAt: string;
  contentHash: string;
  body: B;
};

// ---------- pipeline traces (console) ----------

export type Faults = {
  paraphraseQuote: boolean;
  inventNumber: boolean;
  truncateTranslation: boolean;
  priceFeedDown: boolean;
  emptyGeneration: boolean;
};
export const NO_FAULTS: Faults = {
  paraphraseQuote: false,
  inventNumber: false,
  truncateTranslation: false,
  priceFeedDown: false,
  emptyGeneration: false,
};

export type PublishOutcome =
  | { outcome: 'published'; version: number; previousVersion: number | null }
  | { outcome: 'skipped_identical'; version: number }
  | { outcome: 'rejected_stale'; attemptedAsOf: string; currentAsOf: string }
  | { outcome: 'kept_previous'; version: number | null; reason: string };

export type LogEntry = {
  seq: number;
  runId: string;
  screenKey: string;
  asOf: string;
  /** published, skipped_identical, rejected_stale, kept_previous, blocked or retracted */
  outcome: PublishOutcome['outcome'] | 'blocked' | 'retracted';
  detail: string;
};

export type Finding = {
  check: 'quote' | 'sentence';
  rule: string;
  issueId: string;
  message: string;
  /** For quote mismatches: the part that matched and where it diverged. */
  excerpt?: { matched: string; expected: string; got: string };
};

export type StageStat = { stage: 'ingest' | 'draft' | 'quote' | 'gate' | 'publish'; in: number; out: number; blocked: number };

export type RunTrace = {
  runId: string;
  label: string;
  asOf: string;
  startedAt: string;
  finishedAt: string;
  stages: StageStat[];
  findings: Finding[];
  regenerated: string[];
  /** Screens the old, reference-based scoping would have regenerated for the same changes. */
  legacyRegenerated: string[];
  changes: string[];
  notes: string[];
};

export type SessionTrace = {
  faults: Faults;
  runs: RunTrace[];
  log: LogEntry[];
};

export const faultKey = (f: Faults) =>
  (Object.keys(NO_FAULTS) as (keyof Faults)[]).map((k) => (f[k] ? '1' : '0')).join('');
