import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { createPgPoolExecutor, resetDbExecutorForTest, setDbExecutorForTest, type PgPoolLike } from "@/lib/db/client";
import { ensureDatabaseReady, ensureSchema } from "@/lib/db/schema";
import { setupPgMemTestDatabase } from "./pg-mem";

export async function setupCommerceTestDatabase(options?: { seed?: boolean }) {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return setupPgMemTestDatabase(options);
  const url = new URL(connectionString);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("Commerce integration tests require a local PostgreSQL database.");
  }
  url.searchParams.delete("host");
  url.searchParams.delete("hostaddr");
  url.searchParams.delete("options");

  const schema = `test_commerce_${randomUUID().replaceAll("-", "")}`;
  const control = new Pool({ connectionString: url.toString() });
  const pool = new Pool({ connectionString: url.toString(), options: `-c search_path=${schema}` });
  let schemaCreated = false;
  async function cleanup() {
    resetDbExecutorForTest();
    try {
      await pool.end();
      if (schemaCreated) await control.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally {
      await control.end();
    }
  }

  try {
    await control.query(`CREATE SCHEMA "${schema}"`);
    schemaCreated = true;
    const executor = createPgPoolExecutor(pool as unknown as PgPoolLike);
    setDbExecutorForTest(executor);
    await (options?.seed ? ensureDatabaseReady(executor) : ensureSchema(executor));
    return { cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
