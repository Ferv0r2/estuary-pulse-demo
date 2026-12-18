import { describe, expect, it } from 'vitest';
import { checkQuote } from '../src/checks/quote-check.ts';
import { gateSentences } from '../src/checks/sentence-gate.ts';
import { openDb } from '../src/db/open.ts';
import { NO_FAULTS } from '../src/docs.ts';
import { draftIssue, plant } from '../src/llm/draft.ts';
import { runSession } from '../src/session.ts';
import { NEWS } from '../src/world/news.ts';

const withIssue = NEWS.filter((n) => n.issue);
const draftsFor = (pct = 4.2, hours = 3) => withIssue.map((n) => draftIssue(n.id, n.body, { symbol: 'XYZ', pct, hours })!);
const sourceOf = (newsId: string) => NEWS.find((n) => n.id === newsId)!.body;

describe('clean drafts pass both checks', () => {
  it.each(draftsFor().map((d) => [d.issueId, d]))('%s', (_id, d) => {
    expect(checkQuote(d.issueId, d.quote, sourceOf(d.newsId))).toBeNull();
    expect(gateSentences(d)).toEqual([]);
  });
});

describe('quote check', () => {
  const body = 'The pilot runs for 90 days. "We wanted a price source our auditors already understand," said Omar Haddad.';

  it('accepts a verbatim passage, whatever the whitespace', () => {
    expect(checkQuote('i', '"We wanted a price source our  auditors\nalready understand,"', body)).toBeNull();
  });

  it('rejects a paraphrase and shows where it diverges', () => {
    const f = checkQuote('i', '"We needed a price source our auditors already understand," said Omar Haddad.', body);
    expect(f).toMatchObject({ check: 'quote', rule: 'verbatim', excerpt: { matched: '"We ', got: expect.stringMatching(/^needed/) } });
  });
});

describe('fault injection: each planted error is caught by the check meant for it', () => {
  const clean = draftsFor();

  it('a paraphrased quote fails the quote check', () => {
    const [bad] = plant(clean, { ...NO_FAULTS, paraphraseQuote: true });
    expect(bad!.quote).not.toBe(clean[0]!.quote);
    expect(checkQuote(bad!.issueId, bad!.quote, sourceOf(bad!.newsId))?.rule).toBe('verbatim');
  });

  it('a number the source never stated fails the sentence gate', () => {
    const bad = plant(clean, { ...NO_FAULTS, inventNumber: true })[1]!;
    expect(gateSentences(bad).map((f) => f.rule)).toContain('grounded-numbers');
  });

  it('a translation cut off mid-sentence fails the sentence gate', () => {
    const bad = plant(clean, { ...NO_FAULTS, truncateTranslation: true })[2]!;
    expect(gateSentences(bad).map((f) => f.rule)).toContain('translation-complete');
  });

  it('a translation with a different number fails, even when it is a full sentence', () => {
    const d = clean[0]!;
    const bad = { ...d, translation: [d.translation[0]!.replace(/\d+,\d/, '9,9'), d.translation[1]!] };
    expect(gateSentences(bad).map((f) => f.rule)).toEqual(['translation-numbers']);
  });

  it('investment advice fails the sentence gate', () => {
    const d = clean[0]!;
    expect(gateSentences({ ...d, sentences: [d.sentences[0]!, 'Buy now before the filing is approved.'], translation: d.translation }).map((f) => f.rule)).toContain(
      'no-advice',
    );
  });

  it('in a pipeline run, blocked drafts never reach a published issue screen', async () => {
    const db = await openDb();
    const s = await runSession(db, { ...NO_FAULTS, paraphraseQuote: true, inventNumber: true, truncateTranslation: true });
    const r4 = s.runs.find((r) => r.runId === 'r4')!;
    expect(new Set(r4.findings.map((f) => f.rule))).toEqual(new Set(['verbatim', 'grounded-numbers', 'translation-numbers', 'translation-complete']));
    const pointers = await db.query("SELECT screen_key FROM screen_pointers WHERE screen_key IN ('issue:sui-harborline', 'issue:avax-lumen', 'issue:doge-kitepay')");
    expect(pointers.rows).toEqual([]);
  });
});
