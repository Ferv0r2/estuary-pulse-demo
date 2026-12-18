import { useSyncExternalStore } from 'react';

/** Demo switches that outlive a page load: the "API down" toggle and static-mode retractions. */
export type DemoState = { apiDown: boolean; retracted: string[] };

export const CACHE_STALE_IF_ERROR = 'public, max-age=30, stale-while-revalidate=60, stale-if-error=86400';

const KEY = 'pulse.demo';
const initial: DemoState = { apiDown: false, retracted: [] };
let state: DemoState = (() => {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return initial;
  }
})();
const listeners = new Set<() => void>();

export const demo = {
  get: () => state,
  set(patch: Partial<DemoState>) {
    state = { ...state, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable in a sandboxed frame; the switch still works for this page load.
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useDemo = () => useSyncExternalStore(demo.subscribe, demo.get);
