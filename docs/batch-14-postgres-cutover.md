# Batch 14: PostgreSQL cutover foundation

## Runtime modes

The application now has three explicit persistence modes:

- `off`: D1 remains the durable sandbox store and PostgreSQL is not contacted.
- `shadow`: D1 remains authoritative; each mutation is also committed to PostgreSQL and a reconciliation record is written. PostgreSQL errors are reported but do not interrupt the sandbox.
- `authoritative`: state is hydrated and committed through PostgreSQL. Missing credentials or database errors fail closed; the application never silently falls back to D1.

Promotion must proceed from `off` to `shadow` and only then to `authoritative`. Do not skip the reconciliation phase.

## PostgreSQL write protocol

Migration `005_postgres_cutover.sql` adds a versioned checkpoint, transactional outbox, reconciliation history, and schema migration registry. Checkpoint writes:

1. begin a database transaction;
2. acquire a transaction-scoped advisory lock;
3. lock the current checkpoint and increment its fencing version;
4. replace the JSONB checkpoint and calculate a SHA-256 checksum inside PostgreSQL;
5. add an idempotent outbox event;
6. commit atomically.

The checkpoint preserves compatibility during cutover. The normalized tables from migrations `001–004`, especially the append-only ledger, remain the target production model. Outbox consumers can project existing sandbox aggregates into those tables without coupling HTTP request latency to a large one-time migration.

## Cloudflare connection

Direct Cloudflare deployments should bind a Hyperdrive configuration as `HYPERDRIVE`; the Worker reads its `connectionString`. Local development may use `DATABASE_URL`. Credentials must be runtime secrets and must never be placed in `.openai/hosting.json`, source code, or client-visible environment variables.

## Cutover checklist

1. Provision an empty managed PostgreSQL database and a least-privilege application role.
2. Back up the database and apply migrations `001–005` in order.
3. Bind Hyperdrive and set `POSTGRES_CUTOVER_MODE=shadow`.
4. Exercise all money flows and monitor `persistence_reconciliation_runs`.
5. Drain and verify the outbox projections into the normalized tables.
6. Require repeated zero-mismatch windows and a restore drill.
7. Pause writes, take a final D1/PostgreSQL checksum, then set `authoritative`.
8. Keep `readyForRealMoney=false` until regulated providers and operating controls are independently approved.

Rollback from `authoritative` is a controlled incident procedure, not a configuration toggle: pause mutations, reconcile the latest fencing version, and restore one declared source of truth before reopening.
