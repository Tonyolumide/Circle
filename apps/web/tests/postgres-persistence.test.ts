import assert from "node:assert/strict";
import test from "node:test";
import {
  loadPostgresCheckpoint,
  parsePostgresCutoverMode,
  persistPostgresCheckpoint,
  type PgQueryable,
} from "../src/lib/persistence/postgres";
import type { SandboxStoreSnapshot } from "../src/lib/sandbox-store";

test("cutover mode defaults closed to off", () => {
  assert.equal(parsePostgresCutoverMode(undefined), "off");
  assert.equal(parsePostgresCutoverMode("invalid"), "off");
  assert.equal(parsePostgresCutoverMode("shadow"), "shadow");
  assert.equal(parsePostgresCutoverMode("authoritative"), "authoritative");
});

test("loads an authoritative checkpoint with its fencing version", async () => {
  const snapshot = { version: 2 } as SandboxStoreSnapshot;
  const client: PgQueryable = {
    async query() {
      return {
        rows: [{
          version: "7",
          payload: snapshot,
          checksum: "a".repeat(64),
          updated_at: "2026-07-26T00:00:00.000Z",
        }],
        rowCount: 1,
      };
    },
  };
  const checkpoint = await loadPostgresCheckpoint(client);
  assert.equal(checkpoint?.version, 7);
  assert.equal(checkpoint?.snapshot, snapshot);
});

test("serializes checkpoint writes and emits an idempotent outbox event", async () => {
  const statements: { text: string; values?: unknown[] }[] = [];
  const client: PgQueryable = {
    async query(text, values) {
      statements.push({ text, values });
      if (text.includes("SELECT version")) return { rows: [{ version: "4" }], rowCount: 1 };
      if (text.includes("RETURNING checksum")) return { rows: [{ checksum: "b".repeat(64) }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
  };
  const saved = await persistPostgresCheckpoint(client, { version: 2 } as SandboxStoreSnapshot, "shadow");
  assert.equal(saved.version, 5);
  assert.equal(statements[0].text, "BEGIN");
  assert.match(statements[1].text, /pg_advisory_xact_lock/);
  assert.match(statements[4].text, /persistence_outbox/);
  assert.equal(statements[5].text, "COMMIT");
  assert.equal(statements[4].values?.[2], "sandbox-state:5");
});

test("rolls back the transaction when a checkpoint write fails", async () => {
  const statements: string[] = [];
  const client: PgQueryable = {
    async query(text) {
      statements.push(text);
      if (text.includes("INSERT INTO persistence_checkpoints")) throw new Error("write failed");
      if (text.includes("SELECT version")) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 0 };
    },
  };
  await assert.rejects(
    persistPostgresCheckpoint(client, { version: 2 } as SandboxStoreSnapshot, "authoritative"),
    /write failed/,
  );
  assert.equal(statements.at(-1), "ROLLBACK");
});
