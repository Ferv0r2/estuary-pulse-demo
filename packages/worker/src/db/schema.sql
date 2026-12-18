-- Source data -----------------------------------------------------------------

CREATE TABLE assets (
  id      text PRIMARY KEY,
  symbol  text NOT NULL,
  name    text NOT NULL
);

CREATE TABLE categories (
  id    text PRIMARY KEY,
  name  text NOT NULL,
  blurb text NOT NULL
);

CREATE TABLE category_members (
  category_id text NOT NULL REFERENCES categories(id),
  asset_id    text NOT NULL REFERENCES assets(id),
  relation    text NOT NULL CHECK (relation IN ('same_industry', 'competitor', 'supplier')),
  note        text NOT NULL,
  position    int  NOT NULL,
  PRIMARY KEY (category_id, asset_id)
);

CREATE TABLE prices (
  asset_id text             NOT NULL REFERENCES assets(id),
  ts       timestamptz      NOT NULL,
  price    double precision NOT NULL,
  PRIMARY KEY (asset_id, ts)
);

CREATE TABLE news (
  id           text PRIMARY KEY,
  publisher    text NOT NULL,
  headline     text NOT NULL,
  body         text NOT NULL,
  published_at timestamptz NOT NULL
);

-- One row per (news, candidate coin) the judge looked at.
CREATE TABLE mentions (
  news_id    text NOT NULL REFERENCES news(id),
  asset_id   text NOT NULL REFERENCES assets(id),
  confidence real NOT NULL,
  accepted   boolean NOT NULL,
  PRIMARY KEY (news_id, asset_id)
);

CREATE TABLE issues (
  id          text PRIMARY KEY,
  news_id     text NOT NULL REFERENCES news(id),
  title       text NOT NULL,
  sentences   jsonb NOT NULL,
  translation jsonb NOT NULL,
  quote       text NOT NULL,
  asset_ids   text[] NOT NULL,
  status      text NOT NULL CHECK (status IN ('passed', 'blocked', 'retracted')),
  findings    jsonb NOT NULL DEFAULT '[]',
  drafted_at  timestamptz NOT NULL
);

-- Publishing ------------------------------------------------------------------

-- Every body ever published. Never updated.
CREATE TABLE screen_documents (
  id           serial PRIMARY KEY,
  screen_key   text NOT NULL,
  content_hash text NOT NULL,
  body         jsonb NOT NULL,
  as_of        timestamptz NOT NULL,
  run_id       text NOT NULL
);

-- One row per successful publish.
CREATE TABLE publish_records (
  id           serial PRIMARY KEY,
  screen_key   text NOT NULL,
  document_id  int  NOT NULL REFERENCES screen_documents(id),
  version      int  NOT NULL,
  run_id       text NOT NULL,
  as_of        timestamptz NOT NULL,
  published_at timestamptz NOT NULL,
  UNIQUE (screen_key, version)
);

-- The current published version of each screen. The read API joins through this and nothing else.
CREATE TABLE screen_pointers (
  screen_key   text PRIMARY KEY,
  document_id  int  NOT NULL REFERENCES screen_documents(id),
  version      int  NOT NULL,
  as_of        timestamptz NOT NULL,
  content_hash text NOT NULL,
  retracted_at timestamptz
);
