import { newDb, type IMemoryDb } from "pg-mem";
import {
  createPgPoolExecutor,
  resetDbExecutorForTest,
  setDbExecutorForTest,
  type DbExecutor,
  type PgPoolLike,
} from "@/lib/db/client";
import { ensureDatabaseReady, ensureSchema } from "@/lib/db/schema";

export interface PgMemTestContext {
  memDb: IMemoryDb;
  executor: DbExecutor;
  cleanup: () => void;
}

export function createPgMemExecutor(): {
  memDb: IMemoryDb;
  executor: DbExecutor;
} {
  const memDb = newDb();
  const pgAdapter = memDb.adapters.createPg();
  const pool = new pgAdapter.Pool() as unknown as PgPoolLike;
  const baseExecutor = createPgPoolExecutor(pool);

  const executor: DbExecutor = {
    query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      return baseExecutor.query<T>(sql, params);
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const backup = memDb.backup();
      try {
        return await baseExecutor.transaction(fn);
      } catch (error) {
        backup.restore();
        throw error;
      }
    },
  };

  return { memDb, executor };
}

export async function setupPgMemTestDatabase(options?: {
  seed?: boolean;
}): Promise<PgMemTestContext> {
  const { memDb, executor } = createPgMemExecutor();
  setDbExecutorForTest(executor);
  if (options?.seed) {
    await ensureDatabaseReady(executor);
  } else {
    await ensureSchema(executor);
  }
  return {
    memDb,
    executor,
    cleanup: () => {
      resetDbExecutorForTest();
    },
  };
}
