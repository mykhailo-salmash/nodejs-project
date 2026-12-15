import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import { getContext, runWithContext } from "../context/index.js";
import { AppError } from "../errors/index.js";

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    "postgres://budget_tracker:budget_tracker@127.0.0.1:55432/budget_tracker",
  max: 10,
});

export function connection(): Pool | PoolClient {
  const context = getContext();
  return (context.client as PoolClient | undefined) ?? pool;
}

export async function checkDatabase() {
  await pool.query("SELECT now()");
}

export async function runMigrations() {
  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    const directory = path.resolve(process.cwd(), "apps/api/migrations");
    const files = (await readdir(directory))
      .filter((name) => name.endsWith(".sql"))
      .sort();
    for (const file of files) {
      const existing = await client.query(
        "SELECT 1 FROM schema_migrations WHERE name = $1",
        [file],
      );
      if (existing.rowCount) continue;
      await client.query("BEGIN");
      try {
        await client.query(await readFile(path.join(directory, file), "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
          file,
        ]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
  }
}

function retryable(error: unknown) {
  if (!(error instanceof Error)) return false;
  const code = "code" in error ? String(error.code) : "";
  if (code === "40P01" || code === "40001") return true;
  const message = error.message.toLowerCase();
  return /connection|connect|pool|socket|timeout|econn|57p01|080/.test(message);
}

export async function withTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      const context = getContext();
      const value = await runWithContext({ ...context, client }, () => fn());
      await (async () => {
        await client.query("COMMIT");
      })();
      return value;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      if (attempt < 2 && retryable(error)) {
        await new Promise((resolve) =>
          setTimeout(resolve, attempt === 0 ? 100 : 200),
        );
        continue;
      }
      throw retryable(error)
        ? new AppError("SERVICE_UNAVAILABLE", 503, "Service unavailable")
        : error;
    } finally {
      client.release();
    }
  }
  throw new AppError("SERVICE_UNAVAILABLE", 503, "Service unavailable");
}
