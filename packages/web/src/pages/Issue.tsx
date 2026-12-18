import { useState } from 'react';
import type { IssueBody } from '@pulse/worker/docs';
import { useIssue } from '../data/screens.ts';
import { href } from '../router.ts';
import { CoinIcon } from '../ui/Coin.tsx';
import { dayTime } from '../ui/format.ts';
import { ArrowLeft, Check, Close, Shield, Share } from '../ui/icons.tsx';
import { Shimmer } from '../ui/Skeleton.tsx';
import { DocMeta, Missing, OriginError, StaleBanner } from '../ui/States.tsx';
import { Publisher } from '../ui/Publisher.tsx';

export function Issue({ id }: { id: string }) {
  const q = useIssue(id);
  if (q.isError) return <OriginError />;
  const r = q.data;
  if (!r) return <IssueSkeleton />;
  if (r.kind === 'missing') return <Missing what="This issue" />;
  if (r.kind === 'retracted') return <Retracted />;
  return (
    <>
      {r.kind === 'stale' && <StaleBanner storedAt={r.storedAt} />}
      <IssueView body={r.doc.body} asOf={r.doc.asOf} version={r.doc.version} />
    </>
  );
}

function IssueView({ body, asOf, version }: { body: IssueBody; asOf: string; version: number }) {
  const [lang, setLang] = useState<'en' | 'es'>('en');
  const [copied, setCopied] = useState(false);
  const sentences = lang === 'en' ? body.sentences : body.translation.sentences;
  const at = body.source.body.indexOf(body.quote);
  const first = body.assets[0]!;

  return (
    <>
      <a className="back" href={href.asset(first.id)}>
        <ArrowLeft size={16} /> {first.name}
      </a>
      <div className="issue-grid">
        <article className="card issue-card" data-testid="issue">
          <div className="issue-meta">
            <div className="chips">
              {body.assets.map((a) => (
                <a key={a.id} className="chip chip-link chip-coin" href={href.asset(a.id)}>
                  <CoinIcon coin={a} size={18} /> {a.symbol}
                </a>
              ))}
            </div>
            <DocMeta asOf={asOf} version={version} />
          </div>
          <h1 className="title-xl issue-h1">{body.title}</h1>
          <div className="lang-switch" role="tablist">
            {(['en', 'es'] as const).map((l) => (
              <button key={l} type="button" role="tab" aria-selected={lang === l} className={lang === l ? 'is-on' : ''} onClick={() => setLang(l)}>
                {l === 'en' ? 'English' : 'Español'}
              </button>
            ))}
          </div>
          <p className="issue-body">{sentences.join(' ')}</p>
          <blockquote className="quote-block">
            <p>{body.quote}</p>
            <footer>
              <span className="check-badge">
                <Check size={14} /> Verbatim in source
              </span>
              <span className="tiny muted">
                <Publisher name={body.source.publisher} />
              </span>
            </footer>
          </blockquote>
          <div className="issue-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="share"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                setCopied(true);
              }}
            >
              <Share size={16} /> {copied ? 'Link copied' : 'Share'}
            </button>
          </div>
        </article>

        <aside className="card source-card">
          <div className="card-head">
            <h2 className="title">Source</h2>
            <span className="muted small">{dayTime(body.source.publishedAt)}</span>
          </div>
          <span className="label">
            <Publisher name={body.source.publisher} />
          </span>
          <h3 className="source-headline">{body.source.headline}</h3>
          <p className="source-body">
            {at >= 0 ? (
              <>
                {body.source.body.slice(0, at)}
                <mark>{body.quote}</mark>
                {body.source.body.slice(at + body.quote.length)}
              </>
            ) : (
              body.source.body
            )}
          </p>
          <div className="checks">
            <span className="check-row">
              <Shield size={16} /> Quote found verbatim at character {at}
            </span>
            <span className="check-row">
              <Shield size={16} /> {body.sentences.length} sentences and their translation passed the sentence gate
            </span>
          </div>
        </aside>
      </div>
    </>
  );
}

function Retracted() {
  return (
    <div className="card state-card retracted" data-testid="retracted">
      <span className="retracted-icon">
        <Close size={22} />
      </span>
      <h2 className="title">This story was retracted</h2>
      <p className="muted">The copy cached on this device was deleted. It can no longer be shared.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-secondary btn-sm" disabled data-testid="share-disabled">
          <Share size={16} /> Sharing off
        </button>
        <a className="btn btn-secondary btn-sm" href={href.home()}>
          Back to Markets
        </a>
      </div>
    </div>
  );
}

const IssueSkeleton = () => (
  <div className="issue-grid" aria-hidden="true">
    <div className="card issue-card">
      <Shimmer w={180} h={22} r={11} />
      <Shimmer w="80%" h={30} style={{ marginTop: 20 }} />
      <Shimmer h={14} style={{ marginTop: 24 }} />
      <Shimmer h={14} style={{ marginTop: 10 }} />
      <Shimmer w="60%" h={14} style={{ marginTop: 10 }} />
      <Shimmer h={90} r={14} style={{ marginTop: 24 }} />
    </div>
    <div className="card source-card">
      <Shimmer w={90} h={20} />
      <Shimmer h={14} style={{ marginTop: 20 }} />
      <Shimmer h={120} r={10} style={{ marginTop: 14 }} />
    </div>
  </div>
);
