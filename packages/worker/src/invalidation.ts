// Which screens a change makes stale.
//
// Issue screens show no prices, so a price change must not regenerate them. The old scoping followed
// references instead (issue -> asset -> price), and every price tick regenerated every issue screen
// that mentioned a coin. `legacy` keeps that rule so the console can show the difference.

export type Change =
  | { kind: 'price'; asset: string }
  | { kind: 'news'; newsId: string; assets: string[] }
  | { kind: 'issue'; issueId: string; assets: string[] };

export type ScreenGraph = {
  /** category id -> member asset ids */
  categories: Map<string, string[]>;
  /** issue id -> asset ids, for issues that are published */
  issues: Map<string, string[]>;
};

export type Scoping = 'scoped' | 'legacy';

export function describeChange(c: Change): string {
  if (c.kind === 'price') return `price:${c.asset}`;
  if (c.kind === 'news') return `news:${c.newsId} -> ${c.assets.join(', ') || 'no accepted coin'}`;
  return `issue:${c.issueId}`;
}

export function affectedScreens(changes: Change[], graph: ScreenGraph, scoping: Scoping): string[] {
  const out = new Set<string>();
  const categoriesOf = (asset: string) => [...graph.categories].filter(([, m]) => m.includes(asset)).map(([id]) => id);
  const relatedTo = (asset: string) => new Set(categoriesOf(asset).flatMap((c) => graph.categories.get(c)!));

  for (const c of changes) {
    if (c.kind === 'price') {
      out.add('home');
      // The asset page shows its own price and the 24h change of related assets.
      for (const a of relatedTo(c.asset)) out.add(`asset:${a}`);
      out.add(`asset:${c.asset}`);
      for (const cat of categoriesOf(c.asset)) out.add(`category:${cat}`);
      if (scoping === 'legacy') {
        for (const [issue, assets] of graph.issues) if (assets.includes(c.asset)) out.add(`issue:${issue}`);
      }
    } else if (c.kind === 'news') {
      if (c.assets.length === 0) continue;
      out.add('home');
      for (const a of c.assets) out.add(`asset:${a}`);
    } else {
      out.add('home');
      out.add(`issue:${c.issueId}`);
      for (const a of c.assets) {
        out.add(`asset:${a}`);
        for (const cat of categoriesOf(a)) out.add(`category:${cat}`);
      }
    }
  }
  return [...out].sort(screenOrder);
}

export function screenOrder(a: string, b: string) {
  const rank = (k: string) => ['home', 'asset', 'category', 'issue'].indexOf(k.split(':')[0]!);
  return rank(a) - rank(b) || a.localeCompare(b);
}
