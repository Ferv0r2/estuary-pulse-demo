import { type Faults, faultKey, type SessionTrace } from '@pulse/worker/docs';
import { CACHE_STALE_IF_ERROR, demo } from './demo-state.ts';
import type { DataSource, JudgeEval } from './source.ts';

// Written by `pnpm export:static`. Globbed, so a server-mode type check does not need the files.
const files = import.meta.glob<unknown>('../../static-data/*.json', { eager: true, import: 'default' });
const file = <T,>(name: string) => {
  const f = files[`../../static-data/${name}.json`];
  if (!f) throw new Error(`static-data/${name}.json is missing. Run "pnpm export:static".`);
  return f as T;
};
const screens = file<Record<string, { status: number; body: unknown }>>('screens');
const sessions = file<Record<string, SessionTrace>>('sessions');
const judge = file<JudgeEval>('judge');

const seen = new Set<string>();
const latency = (path: string) => new Promise((r) => setTimeout(r, seen.has(path) ? 120 : 520));

export const activeSource: DataSource = {
  mode: 'static',
  async get(path) {
    await latency(path);
    seen.add(path);
    const issueId = path.match(/^\/v1\/screens\/issues\/(.+)$/)?.[1];
    if (issueId && demo.get().retracted.includes(issueId)) {
      return { status: 410, body: { error: 'retracted', screenKey: `issue:${issueId}`, retractedAt: new Date().toISOString() }, cacheControl: 'no-store' };
    }
    const hit = screens[path];
    if (!hit) return { status: 404, body: { error: 'not_published', screenKey: path }, cacheControl: 'no-store' };
    return { ...hit, cacheControl: hit.status === 200 ? CACHE_STALE_IF_ERROR : 'no-store' };
  },
  async runSession(faults: Faults) {
    await new Promise((r) => setTimeout(r, 900));
    return sessions[faultKey(faults)]!;
  },
  async judge() {
    return judge;
  },
  async retract(issueId) {
    demo.set({ retracted: [...demo.get().retracted, issueId] });
  },
};
