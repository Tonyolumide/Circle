import {
  getSandboxStore,
  restoreSandboxStore,
  snapshotSandboxStore,
  type SandboxStoreSnapshot,
} from "@/lib/sandbox-store";
import {
  loadPostgresCheckpoint,
  parsePostgresCutoverMode,
  persistPostgresCheckpoint,
  recordPersistenceReconciliation,
  withPostgresClient,
  type PostgresCutoverMode,
} from "@/lib/persistence/postgres";

type D1ResultRow = { payload?: string };

export interface CircleD1Database {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    first<T>(): Promise<T | null>;
    run(): Promise<unknown>;
  };
}

const createStateTable = `
  CREATE TABLE IF NOT EXISTS sandbox_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`;

export type DurablePersistenceOptions = {
  db?: CircleD1Database;
  postgresConnectionString?: string;
  postgresMode?: PostgresCutoverMode | string;
};

export async function hydrateDurableSandbox(options?: DurablePersistenceOptions | CircleD1Database) {
  const normalized = isD1Database(options) ? { db: options } : options ?? {};
  const { db, postgresConnectionString } = normalized;
  const postgresMode = parsePostgresCutoverMode(normalized.postgresMode);

  if (postgresMode === "authoritative") {
    if (!postgresConnectionString) throw new Error("PostgreSQL authoritative mode requires a connection string");
    const checkpoint = await withPostgresClient(postgresConnectionString, loadPostgresCheckpoint);
    if (checkpoint) {
      restoreSandboxStore(checkpoint.snapshot);
      return;
    }
  }

  if (!db) {
    getSandboxStore();
    if (postgresMode === "authoritative" && postgresConnectionString) {
      await withPostgresClient(postgresConnectionString, (client) =>
        persistPostgresCheckpoint(client, snapshotSandboxStore(), "authoritative"));
    }
    return;
  }

  await db.prepare(createStateTable).run();
  const row = await db.prepare("SELECT payload FROM sandbox_state WHERE id = 1").first<D1ResultRow>();
  if (row?.payload) {
    restoreSandboxStore(JSON.parse(row.payload) as SandboxStoreSnapshot);
    return;
  }

  await persistDurableSandbox({ db, postgresConnectionString, postgresMode });
}

export async function persistDurableSandbox(options?: DurablePersistenceOptions | CircleD1Database) {
  const normalized = isD1Database(options) ? { db: options } : options ?? {};
  const { db, postgresConnectionString } = normalized;
  const postgresMode = parsePostgresCutoverMode(normalized.postgresMode);
  const snapshot = snapshotSandboxStore();
  const payload = JSON.stringify(snapshot);

  if (db && postgresMode !== "authoritative") {
    await db.prepare(`
      INSERT INTO sandbox_state (id, payload, updated_at)
      VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        payload = excluded.payload,
        updated_at = excluded.updated_at
    `).bind(payload, new Date().toISOString()).run();
  }

  if (postgresMode === "off") return;
  if (!postgresConnectionString) {
    if (postgresMode === "authoritative") throw new Error("PostgreSQL authoritative mode requires a connection string");
    console.error("PostgreSQL shadow write skipped: no connection string");
    return;
  }

  try {
    await withPostgresClient(postgresConnectionString, async (client) => {
      const saved = await persistPostgresCheckpoint(client, snapshot, postgresMode);
      if (postgresMode === "shadow") {
        await recordPersistenceReconciliation(client, {
          d1Payload: payload,
          postgresChecksum: saved.checksum,
          status: "matched",
        });
      }
    });
  } catch (error) {
    if (postgresMode === "authoritative") throw error;
    console.error("PostgreSQL shadow persistence failed", error);
  }
}

function isD1Database(value?: DurablePersistenceOptions | CircleD1Database): value is CircleD1Database {
  return Boolean(value && "prepare" in value && typeof value.prepare === "function");
}
