import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Faults, faultKey, type Finding, type LogEntry, NO_FAULTS, type RunTrace, type SessionTrace } from '@pulse/worker/docs';
import { type LabeledItem, statsAt } from '@pulse/worker/llm/judge';
import { demo, useDemo } from '../data/demo-state.ts';
import { source } from '../data/source.ts';
import { href } from '../router.ts';
import { CoinIcon } from '../ui/Coin.tsx';
import { hhmm } from '../ui/format.ts';
import { Alert, ArrowRight, Check, CloudOff, Layers, Play, Quote, Shield, Terminal } from '../ui/icons.tsx';
import { Shimmer } from '../ui/Skeleton.tsx';

const FAULTS: { key: keyof Faults; title: string; detail: string; caughtBy: string }[] = [
  { key: 'paraphraseQuote', title: 'Paraphrase a quote', detail: 'One word changed inside the quoted passage', caughtBy: 'Quote check' },
  { key: 'inventNumber', title: 'Invent a number', detail: 'The move in sentence 1 multiplied by 2.7', caughtBy: 'Sentence gate' },
  { key: 'truncateTranslation', title: 'Cut off a translation', detail: 'Spanish sentence stops mid-clause', caughtBy: 'Sentence gate' },
  { key: 'priceFeedDown', title: 'Price feed timeout', detail: 'Quote service fails for the 15:00 run', caughtBy: 'Degrades: news still publishes' },
  { key: 'emptyGeneration', title: 'Empty home generation', detail: 'Movers query returns no rows', caughtBy: 'Publish keeps the previous version' },
];

const STAGES = [
  { key: 'ingest', title: 'Ingest', sub: 'news, prices, mention judge' },
  { key: 'draft', title: 'Draft', sub: 'mock LLM explanation' },
  { key: 'quote', title: 'Quote check', sub: 'verbatim in source' },
  { key: 'gate', title: 'Sentence gate', sub: 'numbers, completeness, translation' },
  { key: 'publish', title: 'Publish', sub: 'body + record + pointer, one tx' },
] as const;

export function Console() {
  const [faults, setFaults] = useState<Faults>(NO_FAULTS);
  const [applied, setApplied] = useState<Faults>(NO_FAULTS);
  const mode = source.mode;
  const session = useQuery({
    queryKey: ['session', faultKey(applied)],
    queryFn: async () => source.runSession(applied),
    staleTime: Infinity,
  });
  const dirty = faultKey(faults) !== faultKey(applied);
  const [runId, setRunId] = useState('r4');
  const run = session.data?.runs.find((r) => r.runId === runId);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="label">Worker</span>
          <h1 className="title-xl">Publishing console</h1>
          <p className="muted">
            Five runs on Dec 17 · {mode === 'static' ? 'replaying recorded runs' : 'running live on a scratch PGlite database'}
          </p>
        </div>
        <RunTabs session={session.data} runId={runId} onPick={setRunId} />
      </div>

      <section className="card pipeline-card" data-testid="pipeline">
        <div className="card-head">
          <h2 className="title">
            <Terminal size={18} /> Pipeline {run && <span className="mono run-id">{run.runId}</span>}
          </h2>
          {run && (
            <span className="muted small">
              {run.label} · as-of {hhmm(run.asOf)} · started {hhmm(run.startedAt)}, finished {run.finishedAt.slice(11, 19)}
            </span>
          )}
        </div>
        <Pipeline run={run} loading={session.isFetching} />
        {run && run.notes.length > 0 && (
          <div className="notes">
            {run.notes.map((n) => (
              <span key={n} className="note">
                <Alert size={14} /> {n}
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="console-grid">
        <section className="card faults-card" data-testid="faults">
          <div className="card-head">
            <h2 className="title">
              <Alert size={18} /> Fault injection
            </h2>
            <span className="muted small">Planted in r4</span>
          </div>
          <ul className="toggle-list">
            {FAULTS.map((f) => (
              <li key={f.key}>
                <label className="toggle-row" data-testid={`fault-${f.key}`}>
                  <span className="toggle-text">
                    <span className="toggle-title">{f.title}</span>
                    <span className="tiny muted">{f.detail}</span>
                  </span>
                  <input type="checkbox" className="switch" checked={faults[f.key]} onChange={(e) => setFaults({ ...faults, [f.key]: e.target.checked })} />
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-primary btn-block"
            data-testid="run"
            disabled={session.isFetching}
            onClick={() => {
              setApplied(faults);
              setRunId('r4');
            }}
          >
            <Play size={16} /> {session.isFetching ? 'Running…' : mode === 'static' ? (dirty ? 'Replay with these faults' : 'Replay run') : dirty ? 'Run with these faults' : 'Run again'}
          </button>
        </section>

        <section className="card findings-card" data-testid="findings">
          <div className="card-head">
            <h2 className="title">
              <Shield size={18} /> Checker findings
            </h2>
            <span className="muted small">{session.data ? `${session.data.runs.flatMap((r) => r.findings).length} caught` : ''}</span>
          </div>
          <Findings session={session.data} loading={session.isFetching} />
        </section>
      </div>

      <section className="card log-card" data-testid="publish-log">
        <div className="card-head">
          <h2 className="title">
            <Layers size={18} /> Publish log
          </h2>
          <LogLegend log={session.data?.log} />
        </div>
        {session.data && !session.isFetching ? <PublishLog session={session.data} /> : <LogSkeleton />}
      </section>

      <div className="console-grid console-grid-even">
        <JudgeCard />
        <div className="stack">
          <ScopeCard session={session.data} />
          <EdgeCard />
        </div>
      </div>
    </>
  );
}

function RunTabs({ session, runId, onPick }: { session?: SessionTrace; runId: string; onPick: (id: string) => void }) {
  return (
    <div className="run-tabs" role="tablist">
      {(session?.runs ?? []).map((r) => (
        <button key={r.runId} role="tab" type="button" aria-selected={r.runId === runId} className={r.runId === runId ? 'is-on' : ''} onClick={() => onPick(r.runId)} data-testid={`run-${r.runId}`}>
          <span className="mono">{r.runId}</span>
          <span className="tiny">{hhmm(r.asOf).replace(' UTC', '')}</span>
        </button>
      ))}
    </div>
  );
}

function Pipeline({ run, loading }: { run?: RunTrace; loading: boolean }) {
  return (
    <ol className="pipeline">
      {STAGES.map((s, i) => {
        const stat = run?.stages.find((x) => x.stage === s.key);
        const state = loading || !run ? 'loading' : !stat ? 'skipped' : stat.blocked > 0 ? 'blocked' : 'ok';
        return (
          <li key={s.key} className={`stage stage-${state}`} data-testid={`stage-${s.key}`}>
            <div className="stage-top">
              <span className="stage-index mono">{i + 1}</span>
              <span className="stage-title">{s.title}</span>
              {state === 'ok' && <Check size={16} className="stage-check" />}
              {state === 'blocked' && <span className="stage-x">✕</span>}
            </div>
            <span className="tiny muted">{s.sub}</span>
            <div className="stage-count">
              {state === 'loading' && <Shimmer w={90} h={22} />}
              {state === 'skipped' && <span className="muted small">not in this run</span>}
              {stat && !loading && (
                <>
                  <span className="num stage-num">{stat.out}</span>
                  <span className="muted small"> of {stat.in} {s.key === 'ingest' ? 'news items' : s.key === 'publish' ? 'screens published' : 'passed'}</span>
                  {stat.blocked > 0 && <span className="badge badge-danger stage-blocked-badge">{stat.blocked} blocked</span>}
                </>
              )}
            </div>
            {i < STAGES.length - 1 && <ArrowRight size={16} className="stage-arrow" />}
          </li>
        );
      })}
    </ol>
  );
}

function Findings({ session, loading }: { session?: SessionTrace; loading: boolean }) {
  if (loading || !session) return <div className="finding-list">{[0, 1, 2].map((i) => <Shimmer key={i} h={72} r={12} />)}</div>;
  const all = session.runs.flatMap((r) => r.findings.map((f) => ({ ...f, runId: r.runId })));
  if (all.length === 0) {
    return (
      <div className="empty-findings">
        <Check size={22} />
        <span>Every draft passed both checks. Plant a fault and replay.</span>
      </div>
    );
  }
  return (
    <ul className="finding-list">
      {all.map((f, i) => (
        <li key={i} className="finding" data-testid="finding">
          <div className="finding-top">
            <span className={`badge ${f.check === 'quote' ? 'badge-danger' : 'badge-warn'}`}>{f.check === 'quote' ? <Quote size={12} /> : <Shield size={12} />} {f.rule}</span>
            <span className="mono tiny muted">
              {f.runId} · issue:{f.issueId}
            </span>
          </div>
          <p className="small">{f.message}</p>
          {f.excerpt && <QuoteDiff excerpt={f.excerpt} />}
        </li>
      ))}
    </ul>
  );
}

function QuoteDiff({ excerpt }: { excerpt: NonNullable<Finding['excerpt']> }) {
  return (
    <div className="quote-diff mono tiny">
      <div>
        <span className="diff-tag">source</span>
        <span className="muted">…{excerpt.matched.slice(-28)}</span>
        <span className="diff-ok">{excerpt.expected}</span>…
      </div>
      <div>
        <span className="diff-tag">draft</span>
        <span className="muted">…{excerpt.matched.slice(-28)}</span>
        <span className="diff-bad">{excerpt.got}</span>…
      </div>
    </div>
  );
}

const OUTCOME_LABEL: Record<LogEntry['outcome'], string> = {
  published: 'Published',
  skipped_identical: 'Skipped, identical',
  rejected_stale: 'Rejected, stale',
  kept_previous: 'Kept previous',
  blocked: 'Blocked',
  retracted: 'Retracted',
};

function LogLegend({ log }: { log?: LogEntry[] }) {
  if (!log) return null;
  const counts = log.reduce<Record<string, number>>((a, l) => ((a[l.outcome] = (a[l.outcome] ?? 0) + 1), a), {});
  return (
    <div className="log-legend">
      {(Object.keys(OUTCOME_LABEL) as LogEntry['outcome'][])
        .filter((k) => counts[k])
        .map((k) => (
          <span key={k} className={`outcome outcome-${k}`}>
            {OUTCOME_LABEL[k]} <span className="num">{counts[k]}</span>
          </span>
        ))}
    </div>
  );
}

const ROWS_SHOWN = 4;
const rank: Record<LogEntry['outcome'], number> = { rejected_stale: 0, blocked: 0, retracted: 0, kept_previous: 0, skipped_identical: 1, published: 1 };

function PublishLog({ session }: { session: SessionTrace }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div className="log">
      {session.runs.map((run) => {
        const rows = session.log.filter((l) => l.runId === run.runId).sort((a, b) => rank[a.outcome] - rank[b.outcome] || a.seq - b.seq);
        const shown = open[run.runId] ? rows : rows.slice(0, ROWS_SHOWN);
        return (
          <div key={run.runId} className="log-run" data-testid={`log-${run.runId}`}>
            <div className="log-run-head">
              <span className="mono run-id">{run.runId}</span>
              <span className="log-run-label">{run.label}</span>
              <span className="muted small">as-of {hhmm(run.asOf)}</span>
              <span className="muted small mono">finished {run.finishedAt.slice(11, 19)}</span>
            </div>
            {shown.map((l) => (
              <div key={l.seq} className={`log-row log-${l.outcome}`}>
                <span className={`outcome outcome-${l.outcome}`}>{OUTCOME_LABEL[l.outcome]}</span>
                <span className="mono small log-key">{l.screenKey}</span>
                <span className="small log-detail">{l.detail}</span>
              </div>
            ))}
            {rows.length > ROWS_SHOWN && (
              <button type="button" className="log-more small" onClick={() => setOpen({ ...open, [run.runId]: !open[run.runId] })}>
                {open[run.runId] ? 'Show less' : `+ ${rows.length - ROWS_SHOWN} more`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

const LogSkeleton = () => (
  <div className="log">
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <Shimmer key={i} h={34} r={8} style={{ marginBottom: 8 }} />
    ))}
  </div>
);

function JudgeCard() {
  const judge = useQuery({ queryKey: ['judge'], queryFn: async () => source.judge(), staleTime: Infinity });
  const [t, setT] = useState(0.4);
  const items = judge.data?.items ?? [];
  const s = statsAt(items, t);
  const fps = items.filter((i) => !i.label && i.confidence >= t).sort((a, b) => b.confidence - a.confidence);

  return (
    <section className="card judge-card" data-testid="judge">
      <div className="card-head">
        <h2 className="title">
          <Shield size={18} /> Mention judge threshold
        </h2>
        <span className="muted small">{items.length} human-labeled items</span>
      </div>
      <div className="judge-stats">
        <Stat label="False positives" value={s.fp} tone={s.fp > 0 ? 'bad' : 'good'} testId="judge-fp" />
        <Stat label="Missed mentions" value={s.fn} tone="neutral" />
        <Stat label="Precision" value={`${Math.round(s.precision * 100)}%`} tone="neutral" />
        <Stat label="Recall" value={`${Math.round(s.recall * 100)}%`} tone="neutral" />
      </div>
      <div className="slider-row">
        <span className="mono small">0.30</span>
        <input
          type="range"
          min={0.3}
          max={0.9}
          step={0.01}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          className="slider"
          data-testid="threshold"
          aria-label="Confidence threshold"
          style={{ ['--fill' as string]: `${((t - 0.3) / 0.6) * 100}%` }}
        />
        <span className="mono small">0.90</span>
        <span className="threshold-value mono" data-testid="threshold-value">
          {t.toFixed(2)}
        </span>
      </div>
      <ThresholdChart items={items} t={t} />
      <div className="fp-list">
        <span className="label">{fps.length ? `Accepted, but a human said no (${fps.length})` : 'No false positives at this threshold'}</span>
        {fps.slice(0, 4).map((i) => (
          <FpRow key={i.id} item={i} />
        ))}
      </div>
    </section>
  );
}

function Stat({ label, value, tone, testId }: { label: string; value: number | string; tone: 'good' | 'bad' | 'neutral'; testId?: string }) {
  return (
    <div className={`stat stat-${tone}`}>
      <span className="stat-value num" data-testid={testId}>
        {value}
      </span>
      <span className="tiny muted">{label}</span>
    </div>
  );
}

function FpRow({ item }: { item: LabeledItem }) {
  const sym = item.coin.toUpperCase();
  const parts = item.text.split(new RegExp(`(\\b${item.coin}\\b)`, 'i'));
  return (
    <div className="fp-row">
      <CoinIcon coin={{ symbol: sym }} size={20} />
      <span className="small fp-text">
        {parts.map((p, i) => (p.toLowerCase() === item.coin ? <mark key={i}>{p}</mark> : p))}
      </span>
      <span className="conf">
        <span className="conf-bar" style={{ width: `${item.confidence * 100}%` }} />
      </span>
      <span className="mono tiny">{item.confidence.toFixed(2)}</span>
    </div>
  );
}

function ThresholdChart({ items, t }: { items: LabeledItem[]; t: number }) {
  const W = 560;
  const H = 150;
  const xs = useMemo(() => Array.from({ length: 61 }, (_, i) => 0.3 + i * 0.01), []);
  const curves = useMemo(() => xs.map((x) => statsAt(items, x)), [items, xs]);
  if (!items.length) return <Shimmer h={H} r={12} />;
  const maxY = Math.max(...curves.map((c) => Math.max(c.fp, c.fn)), 1);
  const px = (x: number) => 36 + ((x - 0.3) / 0.6) * (W - 48);
  const py = (y: number) => 12 + (1 - y / maxY) * (H - 36);
  const path = (k: 'fp' | 'fn') => curves.map((c, i) => `${i ? 'L' : 'M'}${px(c.threshold).toFixed(1)},${py(c[k]).toFixed(1)}`).join('');
  return (
    <svg className="threshold-chart" viewBox={`0 0 ${W} ${H}`} width="100%">
      {[0, Math.round(maxY / 2), maxY].map((y) => (
        <g key={y}>
          <line x1={36} x2={W - 12} y1={py(y)} y2={py(y)} className="grid" />
          <text x={28} y={py(y) + 4} textAnchor="end" className="axis">
            {y}
          </text>
        </g>
      ))}
      {[0.4, 0.7].map((x) => (
        <g key={x}>
          <line x1={px(x)} x2={px(x)} y1={8} y2={H - 24} className="ref-line" />
          <text x={px(x)} y={H - 8} textAnchor="middle" className="axis">
            {x.toFixed(1)}
          </text>
        </g>
      ))}
      <path d={path('fp')} className="curve curve-fp" />
      <path d={path('fn')} className="curve curve-fn" />
      <line x1={px(t)} x2={px(t)} y1={8} y2={H - 24} className="t-line" />
      <circle cx={px(t)} cy={py(statsAt(items, t).fp)} r={4.5} className="t-dot-fp" />
      <circle cx={px(t)} cy={py(statsAt(items, t).fn)} r={4.5} className="t-dot-fn" />
      <g className="chart-legend">
        <rect x={W - 210} y={8} width={10} height={3} rx={1.5} className="lg-fp" />
        <text x={W - 194} y={13} className="axis">False positives</text>
        <rect x={W - 96} y={8} width={10} height={3} rx={1.5} className="lg-fn" />
        <text x={W - 80} y={13} className="axis">Missed</text>
      </g>
    </svg>
  );
}

function ScopeCard({ session }: { session?: SessionTrace }) {
  const runs = session?.runs.filter((r) => r.runId === 'r2' || r.runId === 'r4') ?? [];
  const max = Math.max(1, ...runs.map((r) => r.legacyRegenerated.length));
  return (
    <section className="card scope-card" data-testid="scope">
      <div className="card-head">
        <h2 className="title">
          <Layers size={18} /> Invalidation scope
        </h2>
        <span className="muted small">Screens regenerated per run</span>
      </div>
      {runs.length === 0 && <Shimmer h={90} r={10} />}
      {runs.map((r) => {
        const extra = r.legacyRegenerated.filter((k) => !r.regenerated.includes(k));
        return (
          <div key={r.runId} className="scope-run">
            <div className="scope-label">
              <span className="mono run-id">{r.runId}</span>
              <span className="small muted">{r.changes.filter((c) => c.startsWith('price:')).length} price changes · {r.changes.filter((c) => !c.startsWith('price:')).length} news/issue changes</span>
            </div>
            <div className="scope-bar-row">
              <span className="tiny scope-name">Price scope</span>
              <span className="scope-bar">
                <span className="scope-fill is-scoped" style={{ width: `${(r.regenerated.length / max) * 100}%` }} />
              </span>
              <span className="num small">{r.regenerated.length}</span>
            </div>
            <div className="scope-bar-row">
              <span className="tiny scope-name">Via references</span>
              <span className="scope-bar">
                <span className="scope-fill is-legacy" style={{ width: `${(r.legacyRegenerated.length / max) * 100}%` }} />
              </span>
              <span className="num small">{r.legacyRegenerated.length}</span>
            </div>
            {extra.length > 0 && <span className="tiny muted scope-extra">+{extra.length} issue screens a price tick would have rebuilt: {extra.slice(0, 3).join(', ')}…</span>}
          </div>
        );
      })}
    </section>
  );
}

function EdgeCard() {
  const { apiDown, retracted } = useDemo();
  const qc = useQueryClient();
  const mode = source.mode;
  const target = 'sol-basket';
  const done = retracted.includes(target);
  return (
    <section className="card edge-card" data-testid="edge">
      <div className="card-head">
        <h2 className="title">
          <CloudOff size={18} /> Degradation
        </h2>
      </div>
      <label className="toggle-row" data-testid="api-down">
        <span className="toggle-text">
          <span className="toggle-title">API down</span>
          <span className="tiny muted">Screens fall back to the edge copy under stale-if-error</span>
        </span>
        <input
          type="checkbox"
          className="switch"
          checked={apiDown}
          onChange={(e) => {
            demo.set({ apiDown: e.target.checked });
            qc.invalidateQueries({ queryKey: ['screen'] });
          }}
        />
      </label>
      <div className="toggle-row">
        <span className="toggle-text">
          <span className="toggle-title">Retract a story</span>
          <span className="tiny muted">issue:{target} answers 410; clients drop their copy and stop sharing</span>
        </span>
        {done ? (
          <a className="btn btn-secondary btn-sm" href={href.issue(target)} data-testid="open-retracted">
            Open <ArrowRight size={14} />
          </a>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="retract"
            onClick={async () => {
              await source.retract(target);
              if (mode === 'server') demo.set({ retracted: [...retracted, target] });
              qc.invalidateQueries({ queryKey: ['screen'] });
            }}
          >
            Retract
          </button>
        )}
      </div>
      {mode === 'static' && (apiDown || retracted.length > 0) && (
        <button
          type="button"
          className="log-more small"
          onClick={() => {
            demo.set({ apiDown: false, retracted: [] });
            qc.invalidateQueries();
          }}
        >
          Reset demo switches
        </button>
      )}
    </section>
  );
}
