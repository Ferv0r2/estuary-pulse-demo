// Where screen documents come from. In server mode, the Express read API. In static mode, the
// documents the export script wrote, replayed with the same statuses the API would answer with.

import type { Faults, SessionTrace } from '@pulse/worker/docs';
import type { LabeledItem } from '@pulse/worker/llm/judge';

export type SourceResponse = { status: number; body: unknown; cacheControl: string | null };
export type JudgeEval = { threshold: number; items: LabeledItem[] };

export type DataSource = {
  mode: 'server' | 'static';
  get(path: string): Promise<SourceResponse>;
  runSession(faults: Faults): Promise<SessionTrace>;
  judge(): Promise<JudgeEval>;
  retract(issueId: string): Promise<void>;
};

/**
 * The source this build serves from. `./active-source.ts` is the HTTP client; the static build
 * aliases it to `./static-source.ts` (see vite.config.ts), so neither bundle carries the other.
 */
export { activeSource as source } from './active-source.ts';
