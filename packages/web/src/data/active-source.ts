import type { DataSource } from './source.ts';

export const activeSource: DataSource = {
  mode: 'server',
  async get(path) {
    const res = await fetch(path, { headers: { Accept: 'application/json' } });
    return { status: res.status, body: res.status === 304 ? null : await res.json(), cacheControl: res.headers.get('Cache-Control') };
  },
  async runSession(faults) {
    const res = await fetch('/v1/console/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(faults) });
    return res.json();
  },
  async judge() {
    return (await fetch('/v1/console/judge')).json();
  },
  async retract(issueId) {
    await fetch(`/v1/console/retractions/${issueId}`, { method: 'POST' });
  },
};
