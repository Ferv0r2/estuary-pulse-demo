// OpenAPI 3.1 description of the read API. Components are plain JSON Schema (2020-12), so the
// tests validate real responses against them with Ajv.

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const iso = { type: 'string', format: 'date-time' };
const obj = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  required,
  properties,
});
const nullable = (schema: unknown) => ({ anyOf: [schema, { type: 'null' }] });
const relation = { type: 'string', enum: ['same_industry', 'competitor', 'supplier'] };
const issueRef = obj({ id: { type: 'string' }, title: { type: 'string' }, publishedAt: iso });
const envelope = (body: string) =>
  obj({
    screenKey: { type: 'string' },
    version: { type: 'integer', minimum: 1 },
    asOf: iso,
    publishedAt: iso,
    contentHash: { type: 'string' },
    body: ref(body),
  });

const screenResponses = (body: string, description: string) => ({
  '200': {
    description,
    headers: {
      ETag: { schema: { type: 'string' }, description: 'Content hash of the published body.' },
      'Cache-Control': { schema: { type: 'string' }, description: 'Includes stale-if-error, so a CDN keeps serving the last copy when the API is down.' },
    },
    content: { 'application/json': { schema: ref(`${body}Envelope`) } },
  },
  '304': { description: 'Not modified (If-None-Match matched the ETag).' },
  '404': { description: 'Nothing published under this key.', content: { 'application/json': { schema: ref('NotPublished') } } },
  '410': { description: 'The publication was retracted. Clients drop cached copies and block sharing.', content: { 'application/json': { schema: ref('Retracted') } } },
});

const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];

export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Estuary Pulse read API',
    version: '1.0.0',
    description: 'Serves precomputed, published screen documents. Nothing is computed at request time.',
  },
  paths: {
    '/v1/screens/home': { get: { operationId: 'getHome', responses: screenResponses('Home', 'The published home screen.') } },
    '/v1/screens/assets/{id}': { get: { operationId: 'getAsset', parameters: idParam, responses: screenResponses('Asset', 'A published asset screen.') } },
    '/v1/screens/categories/{id}': { get: { operationId: 'getCategory', parameters: idParam, responses: screenResponses('Category', 'A published category screen.') } },
    '/v1/screens/issues/{id}': { get: { operationId: 'getIssue', parameters: idParam, responses: screenResponses('Issue', 'A published issue screen.') } },
    '/v1/console/judge': {
      get: { operationId: 'getJudgeEval', responses: { '200': { description: 'The labeled set with judge confidences.', content: { 'application/json': { schema: ref('JudgeEval') } } } } },
    },
    '/v1/console/sessions': {
      post: {
        operationId: 'runSession',
        description: 'Runs the scripted pipeline session live on a scratch database with the given faults planted.',
        requestBody: { required: true, content: { 'application/json': { schema: ref('Faults') } } },
        responses: { '200': { description: 'The session trace.', content: { 'application/json': { schema: ref('SessionTrace') } } } },
      },
    },
    '/v1/console/retractions/{id}': {
      post: {
        operationId: 'retractIssue',
        parameters: idParam,
        responses: { '200': { description: 'Retracted.', content: { 'application/json': { schema: ref('Retracted') } } }, '404': { description: 'No such publication.' } },
      },
    },
  },
  components: {
    schemas: {
      CoinRef: obj({ id: { type: 'string' }, symbol: { type: 'string' }, name: { type: 'string' } }),
      Quote: {
        oneOf: [
          obj({
            status: { const: 'ok' },
            price: { type: 'number' },
            change24h: { type: 'number' },
            spark: { type: 'array', items: { type: 'number' }, minItems: 2 },
          }),
          obj({ status: { const: 'unavailable' } }),
        ],
      },
      NewsRef: obj({
        id: { type: 'string' },
        headline: { type: 'string' },
        publisher: { type: 'string' },
        publishedAt: iso,
        issueId: nullable({ type: 'string' }),
      }),
      Home: obj({
        movers: {
          type: 'array',
          items: obj({ coin: ref('CoinRef'), quote: ref('Quote'), news: nullable(ref('NewsRef')) }),
        },
        categories: {
          type: 'array',
          items: obj({
            id: { type: 'string' },
            name: { type: 'string' },
            avgChange: nullable({ type: 'number' }),
            leader: ref('CoinRef'),
            members: { type: 'array', items: ref('CoinRef') },
          }),
        },
      }),
      Asset: obj({
        coin: ref('CoinRef'),
        quote: ref('Quote'),
        series: nullable({ type: 'array', items: obj({ t: iso, p: { type: 'number' } }) }),
        news: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['id', 'headline', 'publisher', 'publishedAt', 'issueId', 'move'],
            properties: {
              id: { type: 'string' },
              headline: { type: 'string' },
              publisher: { type: 'string' },
              publishedAt: iso,
              issueId: nullable({ type: 'string' }),
              move: nullable({ type: 'number' }),
            },
          },
        },
        related: {
          type: 'array',
          items: obj({
            coin: ref('CoinRef'),
            relation,
            categoryId: { type: 'string' },
            categoryName: { type: 'string' },
            change24h: nullable({ type: 'number' }),
          }),
        },
        issues: { type: 'array', items: issueRef },
        categories: { type: 'array', items: obj({ id: { type: 'string' }, name: { type: 'string' } }) },
      }),
      Category: obj({
        id: { type: 'string' },
        name: { type: 'string' },
        blurb: { type: 'string' },
        avgChange: nullable({ type: 'number' }),
        groups: {
          type: 'array',
          items: obj({
            relation,
            members: { type: 'array', items: obj({ coin: ref('CoinRef'), note: { type: 'string' }, quote: ref('Quote') }) },
          }),
        },
        issues: { type: 'array', items: issueRef },
      }),
      Issue: obj({
        id: { type: 'string' },
        title: { type: 'string' },
        sentences: { type: 'array', items: { type: 'string' }, minItems: 1 },
        translation: obj({ lang: { const: 'es' }, sentences: { type: 'array', items: { type: 'string' } } }),
        quote: { type: 'string' },
        source: obj({
          id: { type: 'string' },
          headline: { type: 'string' },
          publisher: { type: 'string' },
          publishedAt: iso,
          issueId: nullable({ type: 'string' }),
          body: { type: 'string' },
        }),
        assets: { type: 'array', items: ref('CoinRef') },
      }),
      HomeEnvelope: envelope('Home'),
      AssetEnvelope: envelope('Asset'),
      CategoryEnvelope: envelope('Category'),
      IssueEnvelope: envelope('Issue'),
      Retracted: obj({ error: { const: 'retracted' }, screenKey: { type: 'string' }, retractedAt: iso }),
      NotPublished: obj({ error: { const: 'not_published' }, screenKey: { type: 'string' } }),
      Faults: obj({
        paraphraseQuote: { type: 'boolean' },
        inventNumber: { type: 'boolean' },
        truncateTranslation: { type: 'boolean' },
        priceFeedDown: { type: 'boolean' },
        emptyGeneration: { type: 'boolean' },
      }),
      JudgeEval: obj({
        threshold: { type: 'number' },
        items: {
          type: 'array',
          items: obj({ id: { type: 'string' }, text: { type: 'string' }, coin: { type: 'string' }, label: { type: 'boolean' }, confidence: { type: 'number' } }),
        },
      }),
      SessionTrace: {
        type: 'object',
        required: ['faults', 'runs', 'log'],
        properties: {
          faults: ref('Faults'),
          runs: { type: 'array', items: { type: 'object', required: ['runId', 'label', 'asOf', 'stages', 'findings', 'regenerated', 'legacyRegenerated'] } },
          log: {
            type: 'array',
            items: obj({
              seq: { type: 'integer' },
              runId: { type: 'string' },
              screenKey: { type: 'string' },
              asOf: iso,
              outcome: { enum: ['published', 'skipped_identical', 'rejected_stale', 'kept_previous', 'blocked', 'retracted'] },
              detail: { type: 'string' },
            }),
          },
        },
      },
    },
  },
} as const;
