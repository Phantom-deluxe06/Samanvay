import { Pool } from 'pg';

/** One connection pool per server process (kept on globalThis so dev hot reload doesn't leak pools). */
const g = globalThis as unknown as { __samanvayPool?: Pool };

export function pool(): Pool {
  if (!g.__samanvayPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env, or start with docker compose.');
    g.__samanvayPool = new Pool({ connectionString: url, max: 10 });
  }
  return g.__samanvayPool;
}

export const SCHEMA = /* sql */ `
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS app_state (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  scenario text NOT NULL,
  settings jsonb NOT NULL,
  counters jsonb NOT NULL,
  clock_offset_days integer NOT NULL DEFAULT 0,
  started_real_ms bigint NOT NULL,
  seeded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trusts (
  trust_id text PRIMARY KEY,
  name text NOT NULL,
  chairman text NOT NULL
);

CREATE TABLE IF NOT EXISTS institutions (
  aicte_id text PRIMARY KEY,
  name text NOT NULL,
  city text, state text, region text, type text,
  trust_id text REFERENCES trusts(trust_id),
  aliases text[] NOT NULL DEFAULT '{}',
  search_text text NOT NULL,
  doc jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS institutions_search_trgm ON institutions USING gin (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS institutions_trust ON institutions (trust_id);

CREATE TABLE IF NOT EXISTS cases (
  case_id text PRIMARY KEY,
  received_at timestamptz NOT NULL,
  aicte_id text,
  bureau text NOT NULL,
  status text NOT NULL,
  category text NOT NULL,
  expected_disposal timestamptz,
  doc jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cases_aicte ON cases (aicte_id);
CREATE INDEX IF NOT EXISTS cases_bureau_status ON cases (bureau, status);
CREATE INDEX IF NOT EXISTS cases_raw_trgm ON cases USING gin ((doc->>'rawInstitutionText') gin_trgm_ops);

CREATE TABLE IF NOT EXISTS case_embeddings (
  case_id text PRIMARY KEY REFERENCES cases(case_id) ON DELETE CASCADE,
  model text NOT NULL,
  vec real[] NOT NULL
);

CREATE TABLE IF NOT EXISTS clusters (
  cluster_id text PRIMARY KEY,
  aicte_id text NOT NULL,
  level text NOT NULL,
  status text NOT NULL,
  doc jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS clusters_aicte ON clusters (aicte_id);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  at timestamptz NOT NULL,
  bureau text,
  read boolean NOT NULL DEFAULT false,
  doc jsonb NOT NULL
);

-- Append-only, hash-chained. Each row's hash = sha256(prev_hash + canonical JSON of the row).
CREATE TABLE IF NOT EXISTS audit_events (
  seq integer PRIMARY KEY,
  id text NOT NULL UNIQUE,
  at timestamptz NOT NULL,
  actor text NOT NULL,
  role text NOT NULL,
  action text NOT NULL,
  target text NOT NULL,
  detail text,
  prev_hash char(64) NOT NULL,
  hash char(64) NOT NULL
);
CREATE OR REPLACE FUNCTION audit_events_append_only() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_events is append-only'; END $$ LANGUAGE plpgsql;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_events_no_change') THEN
    CREATE TRIGGER audit_events_no_change BEFORE UPDATE OR DELETE ON audit_events
      FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('PGRC','RB','RO','SENIOR','ADMIN')),
  region text,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
`;
