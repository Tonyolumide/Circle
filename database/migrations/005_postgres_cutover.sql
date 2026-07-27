BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version integer PRIMARY KEY CHECK (version > 0),
  name text NOT NULL UNIQUE,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE persistence_checkpoints (
  stream_key text PRIMARY KEY,
  version bigint NOT NULL CHECK (version > 0),
  payload jsonb NOT NULL,
  checksum text NOT NULL CHECK (char_length(checksum) = 64),
  source text NOT NULL CHECK (source IN ('shadow', 'authoritative')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE persistence_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aggregate_type text NOT NULL,
  aggregate_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error text
);

CREATE TABLE persistence_reconciliation_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stream_key text NOT NULL,
  d1_checksum text NOT NULL CHECK (char_length(d1_checksum) = 64),
  postgres_checksum text CHECK (postgres_checksum IS NULL OR char_length(postgres_checksum) = 64),
  status text NOT NULL CHECK (status IN ('matched', 'mismatched', 'postgres_missing')),
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX persistence_outbox_pending_idx ON persistence_outbox (created_at) WHERE published_at IS NULL;
CREATE INDEX persistence_reconciliation_status_idx ON persistence_reconciliation_runs (status, checked_at DESC);

COMMIT;
