# Estuary Pulse

Live demo: https://pulse.wontae.net

A crypto wallet home that shows the news behind each price move. The UI is the small part. This demo is about the engineering behind the screen:

- A worker that precomputes every screen ahead of time.
- Checks that stop an LLM-written explanation from misquoting a source.
- A read path that keeps showing something useful when parts of the system fail.

**Demo: fictional news and prices.** Tickers and logos are real. Every headline, publisher, company, person and price is invented.

![Home](docs/shots/01-home.png)

## The problem

A wallet home that puts news next to prices has three ways to go wrong:

1. **Slow or inconsistent reads.** Building a screen on request means joining prices, news and LLM text while the user waits. Instead, the worker builds each screen in advance as a document. Each document is stored once, and a pointer moves to it inside the same transaction. Readers only ever see whole versions.
2. **Wrong words under a real ticker.** The LLM drafts a short explanation for each issue. A wrong quote or a made-up number there is worse than having no explanation at all.
3. **Partial outages.** A price feed times out, a run produces nothing, the API goes down, or a story gets corrected. The user should still see something correct.

## What the demo shows

| Concern | Where it lives | How it is shown |
|---|---|---|
| Precomputed publishing with a conditional pointer swap | `packages/worker/src/db/publish.ts` | The pointer moves only `WHERE as_of < new.as_of`. In run r3, a late retry of the 13:30 job is rejected as stale because 14:00 is already live. |
| Idempotent publish | same | Body and pointer are keyed by a content hash. Run r5 replays r4 after a lost ack, so every screen is "skipped, identical" and no new publish record is written. |
| Invalidation scope | `packages/worker/src/invalidation.ts` | A price tick rebuilds the screens that show that price, not the issue screens that only mention the coin. The console compares the scoped count with the reference-based count for each run. |
| LLM quote check | `packages/worker/src/checks/quote-check.ts` | A quote must appear verbatim in the source, ignoring whitespace. A planted paraphrase is caught, and the finding shows where the quote diverges. |
| Sentence gate | `packages/worker/src/checks/sentence-gate.ts` | Each sentence must be complete. Every number must come from the source or the measured move. No advice is allowed. The Spanish translation must be complete and carry the same numbers. |
| Mention-judge threshold | `packages/worker/src/llm/judge.ts`, `world/labeled-set.ts` | 100 hand-labeled headlines. At a threshold of 0.40 there are 20 false positives and 1 miss. At 0.70 there are 0 false positives and 7 misses. |
| Graceful degradation | `packages/web/src/data/` | Price failure: news still shows and prices read "unavailable". Empty generation: the previous home stays live. Retraction: a 410 deletes the cached copy and turns sharing off. API down: an edge cache serves the last good copy under `stale-if-error`. |

The LLM is a deterministic mock. Faults are planted on purpose so that every check has something to catch. The judge numbers come from this demo's own labeled set.

## Layout

```
packages/worker   TypeScript + PGlite (in-process Postgres). World data, mock LLM, checks, publish, sessions.
packages/api      Express 5 read API with an OpenAPI 3.1 spec. ETag/304, Cache-Control with stale-if-error,
                  404 for unpublished keys, 410 for retracted ones. Responses are validated against the spec in tests.
packages/web      React + TypeScript + Vite + TanStack Query. Home, Asset, Category, Issue, Publishing console.
scripts/capture.mjs   Playwright screenshots and a CDP-screencast walkthrough video.
```

## Run it

Requires Node and pnpm (tested on Node 24).

```sh
pnpm install
pnpm test           # worker, api and web tests
pnpm build          # all packages
```

**Server mode** runs the live API on PGlite, with the console driving real pipeline runs:

```sh
pnpm dev            # seeds .data/pglite, API on :8787, Vite on :5181 (proxies /v1)
```

**Static mode** is a single self-contained HTML file. It needs no server and works over `file://`:

```sh
pnpm build:static   # exports the published docs to JSON, then inlines everything into one file
open packages/web/dist-static/index.html
```

In static mode, the console replays recorded runs: all 32 fault combinations were recorded ahead of time. The API-down and retraction toggles behave the same as in server mode.

**Screenshots and video:**

```sh
node scripts/capture.mjs            # writes docs/shots/*.png and docs/shots/walkthrough.mp4 (needs ffmpeg)
```

## Screens

| | |
|---|---|
| ![Asset](docs/shots/02-asset-news-markers.png) | ![Category](docs/shots/03-category.png) |
| ![Console](docs/shots/04-console-fault-caught.png) | ![Threshold](docs/shots/05-threshold-0.40.png) |
| ![API down](docs/shots/07-api-down-stale-if-error.png) | ![Retracted](docs/shots/09-retracted.png) |

## Deploy

The live demo is a static build served by Cloudflare. `pnpm build:static` then `npx wrangler deploy` publishes it; `wrangler.jsonc` holds the custom domain.
