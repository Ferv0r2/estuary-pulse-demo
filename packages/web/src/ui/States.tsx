import { useQueryClient } from '@tanstack/react-query';
import { demo } from '../data/demo-state.ts';
import { hhmm } from './format.ts';
import { CloudOff, Clock } from './icons.tsx';

/** Shown when the origin failed and the edge served its last good copy. */
export function StaleBanner({ storedAt }: { storedAt: number }) {
  const t = new Date(storedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <div className="banner banner-warn" role="status" data-testid="stale-banner">
      <CloudOff size={18} />
      <div>
        <strong>The API is not answering.</strong> Showing the copy the edge cached at {t}, served under <code>stale-if-error</code>.
      </div>
      <button type="button" className="btn btn-sm btn-ghost-warn" onClick={() => demo.set({ apiDown: false })}>
        Bring API back
      </button>
    </div>
  );
}

export function DocMeta({ asOf, version }: { asOf: string; version: number }) {
  return (
    <span className="doc-meta" data-testid="doc-meta">
      <Clock size={14} />
      As of {hhmm(asOf)} <span className="dot-sep" /> published v{version}
    </span>
  );
}

export function OriginError() {
  const qc = useQueryClient();
  return (
    <div className="card state-card" data-testid="origin-error">
      <CloudOff size={28} />
      <h2 className="title">Can't reach Estuary</h2>
      <p className="muted">There is no cached copy of this screen on this device yet.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { demo.set({ apiDown: false }); qc.invalidateQueries(); }}>
          Bring API back
        </button>
      </div>
    </div>
  );
}

export function Missing({ what }: { what: string }) {
  return (
    <div className="card state-card">
      <h2 className="title">{what} is not published</h2>
      <p className="muted">The read API serves only published documents.</p>
    </div>
  );
}
