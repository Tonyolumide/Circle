import {
  getSandboxStore,
  restoreSandboxStore,
  snapshotSandboxStore,
  type SandboxStoreSnapshot,
} from "@/lib/sandbox-store";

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

export async function hydrateDurableSandbox(db?: CircleD1Database) {
  if (!db) {
    getSandboxStore();
    return;
  }

  await db.prepare(createStateTable).run();
  const row = await db.prepare("SELECT payload FROM sandbox_state WHERE id = 1").first<D1ResultRow>();
  if (row?.payload) {
    restoreSandboxStore(JSON.parse(row.payload) as SandboxStoreSnapshot);
    return;
  }

  await persistDurableSandbox(db);
}

export async function persistDurableSandbox(db?: CircleD1Database) {
  if (!db) return;
  const payload = JSON.stringify(snapshotSandboxStore());
  await db.prepare(`
    INSERT INTO sandbox_state (id, payload, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      payload = excluded.payload,
      updated_at = excluded.updated_at
  `).bind(payload, new Date().toISOString()).run();
}
