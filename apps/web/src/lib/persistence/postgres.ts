import { Client, type ClientConfig, type QueryResultRow } from "pg";
import type { SandboxStoreSnapshot } from "@/lib/sandbox-store";

export type PostgresCutoverMode = "off" | "shadow" | "authoritative";
export type PostgresCheckpoint = {
  version: number;
  snapshot: SandboxStoreSnapshot;
  checksum: string;
  updatedAt: string;
};

type PgQueryResult = { rows: QueryResultRow[]; rowCount: number | null };
export interface PgQueryable {
  query(text: string, values?: unknown[]): Promise<PgQueryResult>;
}

type CheckpointRow = QueryResultRow & {
  version: string | number;
  payload: SandboxStoreSnapshot;
  checksum: string;
  updated_at: Date | string;
};

export function parsePostgresCutoverMode(value?: string): PostgresCutoverMode {
  return value === "authoritative" || value === "shadow" ? value : "off";
}

export function postgresClientConfig(connectionString: string): ClientConfig {
  return {
    connectionString,
    application_name: "the-circle-web",
    statement_timeout: 10_000,
    query_timeout: 12_000,
    connectionTimeoutMillis: 5_000,
  };
}

export async function withPostgresClient<T>(connectionString: string, operation: (client: PgQueryable) => Promise<T>) {
  const client = new Client(postgresClientConfig(connectionString));
  await client.connect();
  try {
    return await operation(client);
  } finally {
    await client.end();
  }
}

export async function loadPostgresCheckpoint(client: PgQueryable): Promise<PostgresCheckpoint | undefined> {
  const result = await client.query(`
    SELECT version, payload, checksum, updated_at
    FROM persistence_checkpoints
    WHERE stream_key = $1
  `, ["sandbox-state"]);
  const row = result.rows[0] as CheckpointRow | undefined;
  if (!row) return undefined;
  return {
    version: Number(row.version),
    snapshot: row.payload,
    checksum: row.checksum,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

export async function persistPostgresCheckpoint(
  client: PgQueryable,
  snapshot: SandboxStoreSnapshot,
  source: "shadow" | "authoritative",
) {
  const payload = JSON.stringify(snapshot);
  await client.query("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["circle:persistence:sandbox-state"]);
    const current = await client.query(`
      SELECT version FROM persistence_checkpoints WHERE stream_key = $1 FOR UPDATE
    `, ["sandbox-state"]);
    const nextVersion = Number((current.rows[0] as { version?: string | number } | undefined)?.version ?? 0) + 1;
    const saved = await client.query(`
      INSERT INTO persistence_checkpoints (stream_key, version, payload, checksum, source, updated_at)
      VALUES ($1, $2, $3::jsonb, encode(digest(convert_to($3, 'UTF8'), 'sha256'), 'hex'), $4, now())
      ON CONFLICT (stream_key) DO UPDATE SET
        version = excluded.version,
        payload = excluded.payload,
        checksum = excluded.checksum,
        source = excluded.source,
        updated_at = excluded.updated_at
      RETURNING checksum
    `, ["sandbox-state", nextVersion, payload, source]);
    const checksum = (saved.rows[0] as { checksum: string }).checksum;
    await client.query(`
      INSERT INTO persistence_outbox (aggregate_type, aggregate_id, event_type, payload, idempotency_key)
      VALUES ('application_state', $1, 'checkpoint.saved', $2::jsonb, $3)
    `, ["sandbox-state", JSON.stringify({ version: nextVersion, checksum, source }), `sandbox-state:${nextVersion}`]);
    await client.query("COMMIT");
    return { version: nextVersion, checksum };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function recordPersistenceReconciliation(client: PgQueryable, input: {
  d1Payload: string;
  postgresChecksum?: string;
  status: "matched" | "mismatched" | "postgres_missing";
}) {
  await client.query(`
    INSERT INTO persistence_reconciliation_runs (
      stream_key, d1_checksum, postgres_checksum, status, checked_at
    )
    VALUES (
      $1,
      encode(digest(convert_to($2, 'UTF8'), 'sha256'), 'hex'),
      $3,
      $4,
      now()
    )
  `, ["sandbox-state", input.d1Payload, input.postgresChecksum ?? null, input.status]);
}

export async function probePostgres(client: PgQueryable) {
  const result = await client.query(`
    SELECT COALESCE(MAX(version), 0) AS schema_version FROM schema_migrations
  `);
  return { reachable: true, schemaVersion: Number((result.rows[0] as { schema_version?: string | number } | undefined)?.schema_version ?? 0) };
}
