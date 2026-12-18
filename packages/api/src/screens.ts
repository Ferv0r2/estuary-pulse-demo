import type { Db } from '@pulse/worker/db/open';
import { readPublished } from '@pulse/worker/db/publish';

export const CACHE_CONTROL = 'public, max-age=30, stale-while-revalidate=60, stale-if-error=86400';

export type ScreenResponse = { status: 200 | 404 | 410; headers: Record<string, string>; body: unknown };

/** The whole read path. Express serves it; the static export writes it to files. */
export async function screenResponse(db: Db, screenKey: string): Promise<ScreenResponse> {
  const doc = await readPublished(db, screenKey);
  if (doc.status === 'missing') {
    return { status: 404, headers: { 'Cache-Control': 'no-store' }, body: { error: 'not_published', screenKey } };
  }
  if (doc.status === 'retracted') {
    return { status: 410, headers: { 'Cache-Control': 'no-store' }, body: { error: 'retracted', screenKey, retractedAt: doc.retractedAt } };
  }
  const { status: _status, ...envelope } = doc;
  return { status: 200, headers: { ETag: `"${doc.contentHash}"`, 'Cache-Control': CACHE_CONTROL }, body: envelope };
}

export const ROUTES = [
  { path: '/v1/screens/home', key: () => 'home' },
  { path: '/v1/screens/assets/:id', key: (id: string) => `asset:${id}` },
  { path: '/v1/screens/categories/:id', key: (id: string) => `category:${id}` },
  { path: '/v1/screens/issues/:id', key: (id: string) => `issue:${id}` },
] as const;

/** The URL path for a screen key, as the web client requests it. */
export function screenPath(screenKey: string) {
  const [kind, id] = screenKey.split(':');
  if (kind === 'home') return '/v1/screens/home';
  return `/v1/screens/${kind === 'asset' ? 'assets' : kind === 'category' ? 'categories' : 'issues'}/${id}`;
}
