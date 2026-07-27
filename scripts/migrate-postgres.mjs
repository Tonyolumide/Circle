import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) throw new Error("DATABASE_URL is required");

const migrationDirectory = resolve(process.cwd(), "database", "migrations");
const files = (await readdir(migrationDirectory))
  .filter((file) => /^\d{3}_.+\.sql$/.test(file))
  .sort();
const client = new pg.Client({
  connectionString,
  application_name: "the-circle-migrations",
  connectionTimeoutMillis: 5_000,
  statement_timeout: 60_000,
});

await client.connect();
try {
  await client.query("SELECT pg_advisory_lock(hashtext($1))", ["circle:schema-migrations"]);
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version integer PRIMARY KEY CHECK (version > 0),
      name text NOT NULL UNIQUE,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  for (const file of files) {
    const version = Number(file.slice(0, 3));
    const sql = await readFile(resolve(migrationDirectory, file), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const existing = await client.query(
      "SELECT checksum FROM schema_migrations WHERE version = $1",
      [version],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].checksum !== checksum) {
        throw new Error(`Migration ${file} checksum differs from the applied version`);
      }
      continue;
    }

    await client.query(sql);
    await client.query(`
      INSERT INTO schema_migrations (version, name, checksum)
      VALUES ($1, $2, $3)
      ON CONFLICT (version) DO UPDATE SET name = excluded.name, checksum = excluded.checksum
    `, [version, file.replace(/\.sql$/, ""), checksum]);
    process.stdout.write(`Applied ${file}\n`);
  }
} finally {
  await client.query("SELECT pg_advisory_unlock(hashtext($1))", ["circle:schema-migrations"]).catch(() => undefined);
  await client.end();
}
