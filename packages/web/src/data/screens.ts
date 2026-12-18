import { useQuery } from '@tanstack/react-query';
import type { AssetBody, CategoryBody, HomeBody, IssueBody, PublishedDoc } from '@pulse/worker/docs';
import { demo } from './demo-state.ts';
import { edge } from './edge.ts';
import { source } from './source.ts';

export type ScreenResult<B> =
  | { kind: 'fresh'; doc: PublishedDoc<B> }
  /** The origin failed; this is the edge's last good copy. */
  | { kind: 'stale'; doc: PublishedDoc<B>; storedAt: number }
  | { kind: 'retracted'; retractedAt: string }
  | { kind: 'missing' };

export class OriginDown extends Error {
  constructor() {
    super('The API did not answer.');
  }
}

export async function fetchScreen<B>(path: string): Promise<ScreenResult<B>> {
  try {
    if (demo.get().apiDown) {
      await new Promise((r) => setTimeout(r, 450));
      throw new OriginDown();
    }
    const res = await source.get(path);
    if (res.status === 410) {
      edge.drop(path);
      return { kind: 'retracted', retractedAt: (res.body as { retractedAt: string }).retractedAt };
    }
    if (res.status === 404) return { kind: 'missing' };
    if (res.status >= 500) throw new OriginDown();
    edge.store(path, res.body, res.cacheControl);
    return { kind: 'fresh', doc: res.body as PublishedDoc<B> };
  } catch (e) {
    const copy = edge.fallback(path);
    if (copy) return { kind: 'stale', doc: copy.body as PublishedDoc<B>, storedAt: copy.storedAt };
    throw e instanceof OriginDown ? e : new OriginDown();
  }
}

const useScreen = <B,>(path: string) =>
  useQuery({ queryKey: ['screen', path], queryFn: () => fetchScreen<B>(path), staleTime: 0, retry: false });

export const useHome = () => useScreen<HomeBody>('/v1/screens/home');
export const useAsset = (id: string) => useScreen<AssetBody>(`/v1/screens/assets/${id}`);
export const useCategory = (id: string) => useScreen<CategoryBody>(`/v1/screens/categories/${id}`);
export const useIssue = (id: string) => useScreen<IssueBody>(`/v1/screens/issues/${id}`);
