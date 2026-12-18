import { useSyncExternalStore } from 'react';

// Hash routes, so the static build works from file:// with no server rewrites.
export type Route =
  | { page: 'home' }
  | { page: 'asset'; id: string }
  | { page: 'category'; id: string }
  | { page: 'issue'; id: string }
  | { page: 'console' };

export function parse(hash: string): Route {
  const [, page, id] = hash.replace(/^#/, '').split('/');
  if (page === 'asset' && id) return { page: 'asset', id };
  if (page === 'category' && id) return { page: 'category', id };
  if (page === 'issue' && id) return { page: 'issue', id };
  if (page === 'console') return { page: 'console' };
  return { page: 'home' };
}

export const href = {
  home: () => '#/',
  asset: (id: string) => `#/asset/${id}`,
  category: (id: string) => `#/category/${id}`,
  issue: (id: string) => `#/issue/${id}`,
  console: () => '#/console',
};

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash);
