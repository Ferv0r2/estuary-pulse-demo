// A deterministic stand-in for the LLM that writes issue explanations. It returns canned prose per
// news item, filled with the measured price move. Faults are planted afterwards, in plant().

import type { Faults } from '../docs.ts';
import { NEWS } from '../world/news.ts';

export type Draft = {
  issueId: string;
  newsId: string;
  title: string;
  sentences: string[];
  translation: string[];
  quote: string;
  /** Numbers the draft may state: those in the source, plus the measured move. */
  allowedNumbers: string[];
};

export type MoveFact = { symbol: string; pct: number; hours: number };

const fmtEn = (n: number) => Math.abs(n).toFixed(1);
const fmtEs = (n: number) => Math.abs(n).toFixed(1).replace('.', ',');

export function draftIssue(newsId: string, sourceBody: string, move: MoveFact): Draft | null {
  const spec = NEWS.find((n) => n.id === newsId)?.issue;
  if (!spec) return null;

  const up = move.pct >= 0;
  const windowEn = move.hours <= 1 ? 'in the first hour' : `in the ${move.hours} hours`;
  const windowEs = move.hours <= 1 ? 'en la primera hora' : `en las ${move.hours} horas`;
  return {
    issueId: newsId.slice(2),
    newsId,
    title: spec.title,
    sentences: [`${move.symbol} ${up ? 'rose' : 'fell'} ${fmtEn(move.pct)}% ${windowEn} after ${spec.whatEn}.`, spec.contextEn],
    translation: [
      `${move.symbol} ${up ? 'subió' : 'cayó'} un ${fmtEs(move.pct)} % ${windowEs} después de que ${spec.whatEs}.`,
      spec.contextEs,
    ],
    quote: spec.quote,
    allowedNumbers: [...numbersIn(`${fmtEn(move.pct)} ${move.hours}`, 'en'), ...numbersIn(sourceBody, 'en')],
  };
}

/** Plants the faults a real model produces. Each fault lands on a different draft of the run. */
export function plant(drafts: Draft[], faults: Faults): Draft[] {
  return drafts.map((d, i) => {
    const out = { ...d, sentences: [...d.sentences], translation: [...d.translation] };
    if (faults.paraphraseQuote && i === 0) {
      // "said" -> "says", and one word swapped: reads the same, is not what the source printed.
      out.quote = d.quote.replace(/\bsaid\b/, 'says').replace(/\bmost\b|\bour\b|\bwanted\b|\bwill\b|\bbefore\b/, (w) => ({ most: 'top', our: 'the', wanted: 'needed', will: "'ll", before: 'ahead of' })[w] ?? w);
    }
    if (faults.inventNumber && i === (drafts.length > 1 ? 1 : 0)) {
      out.sentences[0] = d.sentences[0]!.replace(/\d+\.\d/, (m) => (Number(m) * 2.7).toFixed(1));
    }
    if (faults.truncateTranslation && i === (drafts.length > 2 ? 2 : drafts.length - 1)) {
      const s = d.translation[0]!;
      out.translation[0] = s.slice(0, Math.floor(s.length * 0.55)).trimEnd();
    }
    return out;
  });
}

/** Numbers as values, so "40,000" (en) and "40.000" (es) compare equal. */
export function numbersIn(text: string, lang: 'en' | 'es'): string[] {
  const raw = text.match(/\d[\d.,]*\d|\d/g) ?? [];
  return raw.map((r) => {
    const n =
      lang === 'en'
        ? r.replace(/,(?=\d{3}\b)/g, '')
        : r.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
    return String(Number(n));
  });
}
