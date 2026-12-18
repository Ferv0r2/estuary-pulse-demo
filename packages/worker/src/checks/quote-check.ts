import type { Finding } from '../docs.ts';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * The quoted passage must appear verbatim in the source. Whitespace is the only thing normalized.
 * On a miss, reports the longest prefix that does match and where the quote diverges.
 */
export function checkQuote(issueId: string, quote: string, source: string): Finding | null {
  const q = norm(quote);
  const s = norm(source);
  if (q.length > 0 && s.includes(q)) return null;

  let lo = 0;
  let hi = q.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (s.includes(q.slice(0, mid))) lo = mid;
    else hi = mid - 1;
  }
  const matched = q.slice(0, lo);
  const at = s.indexOf(matched);
  return {
    check: 'quote',
    rule: 'verbatim',
    issueId,
    message: q.length === 0 ? 'Quote is empty.' : `Quote diverges from the source after ${lo} of ${q.length} characters.`,
    excerpt: { matched, expected: s.slice(at + lo, at + lo + 24), got: q.slice(lo, lo + 24) },
  };
}
