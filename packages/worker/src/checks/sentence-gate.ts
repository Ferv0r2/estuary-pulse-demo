import type { Finding } from '../docs.ts';
import { numbersIn } from '../llm/draft.ts';

const ADVICE = /\b(buy|sell) now\b|\bguarantee[ds]?\b|\bto the moon\b|\bprice target\b|\bcan'?t lose\b|\bfinancial advice\b/i;
const TERMINAL = /[.!?]["”']?$/;

type GateInput = { issueId: string; sentences: string[]; translation: string[]; allowedNumbers: string[] };

/** Every issue sentence and its translation passes these rules, or the issue does not publish. */
export function gateSentences({ issueId, sentences, translation, allowedNumbers }: GateInput): Finding[] {
  const findings: Finding[] = [];
  const fail = (rule: string, message: string) => findings.push({ check: 'sentence', rule, issueId, message });
  const allowed = new Set(allowedNumbers);

  sentences.forEach((s, i) => {
    const words = s.split(/\s+/).filter(Boolean).length;
    if (!/^["A-Z0-9]/.test(s) || !TERMINAL.test(s) || words < 5 || words > 40) {
      fail('complete-sentence', `Sentence ${i + 1} is not a complete sentence: "${s}"`);
    }
    for (const n of numbersIn(s, 'en')) {
      if (!allowed.has(n)) fail('grounded-numbers', `Sentence ${i + 1} states ${n}, which is not in the source or the measured move.`);
    }
    if (ADVICE.test(s)) fail('no-advice', `Sentence ${i + 1} reads as investment advice.`);
  });

  if (translation.length !== sentences.length) {
    fail('translation-complete', `Translation has ${translation.length} sentences for ${sentences.length}.`);
  }
  translation.forEach((t, i) => {
    const en = sentences[i] ?? '';
    if (!TERMINAL.test(t)) fail('translation-complete', `Translation ${i + 1} is cut off: "${t}"`);
    if (t === en) fail('translation-complete', `Translation ${i + 1} is the English text.`);
    const want = numbersIn(en, 'en').sort().join(',');
    const got = numbersIn(t, 'es').sort().join(',');
    if (want !== got) fail('translation-numbers', `Translation ${i + 1} has numbers [${got}], the sentence has [${want}].`);
  });
  return findings;
}
