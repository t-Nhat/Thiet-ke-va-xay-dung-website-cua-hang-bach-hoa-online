import { Pool } from "pg";

export interface DbQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<DbQueryResult<T>>;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
}

export interface PgQueryResultLike {
  rows: unknown[];
  rowCount: number | null;
}

export interface PgClientLike {
  query(text: string, values?: unknown[]): Promise<PgQueryResultLike>;
  release(err?: Error | boolean): void;
}

export interface PgPoolLike {
  query(text: string, values?: unknown[]): Promise<PgQueryResultLike>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

export class DatabaseNotConfiguredError extends Error {
  readonly code = "DATABASE_UNCONFIGURED";
  readonly statusCode = 503;

  constructor(
    message = "DATABASE_URL is not configured. PostgreSQL connection is required."
  ) {
    super(message);
    this.name = "DatabaseNotConfiguredError";
    Object.setPrototypeOf(this, DatabaseNotConfiguredError.prototype);
  }
}

export function isDatabaseNotConfiguredError(
  error: unknown
): error is DatabaseNotConfiguredError {
  if (error instanceof DatabaseNotConfiguredError) {
    return true;
  }
  if (typeof error === "object" && error !== null) {
    const candidate = error as { code?: unknown; name?: unknown };
    return (
      candidate.code === "DATABASE_UNCONFIGURED" ||
      candidate.name === "DatabaseNotConfiguredError"
    );
  }
  return false;
}

interface DbGlobalState {
  testExecutor: DbExecutor | null;
  pool: Pool | null;
  poolUrl: string | null;
  runtimeExecutor: DbExecutor | null;
}

const DB_GLOBAL_SYMBOL = Symbol.for("__bachhoanhungoc_db_state__");

function getDbState(): DbGlobalState {
  const globalStore = globalThis as Record<symbol, DbGlobalState | undefined>;
  let state = globalStore[DB_GLOBAL_SYMBOL];
  if (!state) {
    state = {
      testExecutor: null,
      pool: null,
      poolUrl: null,
      runtimeExecutor: null,
    };
    globalStore[DB_GLOBAL_SYMBOL] = state;
  }
  return state;
}

function createClientExecutor(client: PgClientLike): DbExecutor {
  const txExecutor: DbExecutor = {
    async query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<DbQueryResult<T>> {
      const result = await client.query(sql, params);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount ?? result.rows.length,
      };
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return fn(txExecutor);
    },
  };
  return txExecutor;
}

export function createPgPoolExecutor(pool: PgPoolLike): DbExecutor {
  return {
    async query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<DbQueryResult<T>> {
      const result = await pool.query(sql, params);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount ?? result.rows.length,
      };
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      const txExecutor = createClientExecutor(client);
      try {
        await client.query("BEGIN");
        const result = await fn(txExecutor);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Ignore rollback failure so original error is preserved
        }
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

function getOrCreateLazyRuntimeExecutor(connectionString: string): DbExecutor {
  const state = getDbState();
  if (state.runtimeExecutor && state.poolUrl === connectionString) {
    return state.runtimeExecutor;
  }

  if (state.pool && state.poolUrl !== connectionString) {
    const oldPool = state.pool;
    state.pool = null;
    state.runtimeExecutor = null;
    void oldPool.end().catch(() => undefined);
  }

  const ensurePoolExecutor = (): DbExecutor => {
    const current = getDbState();
    if (!current.pool || current.poolUrl !== connectionString) {
      current.pool = new Pool({ connectionString });
      current.poolUrl = connectionString;
    }
    return createPgPoolExecutor(current.pool);
  };

  const lazyExecutor: DbExecutor = {
    query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<DbQueryResult<T>> {
      return ensurePoolExecutor().query<T>(sql, params);
    },
    transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return ensurePoolExecutor().transaction(fn);
    },
  };

  state.poolUrl = connectionString;
  state.runtimeExecutor = lazyExecutor;
  return lazyExecutor;
}

export function isPgConfigured(): boolean {
  const state = getDbState();
  return Boolean(state.testExecutor || process.env.DATABASE_URL?.trim());
}

export function getDbExecutor(): DbExecutor {
  const state = getDbState();
  if (state.testExecutor) {
    return state.testExecutor;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new DatabaseNotConfiguredError();
  }

  return getOrCreateLazyRuntimeExecutor(databaseUrl);
}

export function setDbExecutorForTest(executor: DbExecutor | null): void {
  getDbState().testExecutor = executor;
}

export function resetDbExecutorForTest(): void {
  getDbState().testExecutor = null;
}

export async function closeDbPool(): Promise<void> {
  const state = getDbState();
  const pool = state.pool;
  state.pool = null;
  state.poolUrl = null;
  state.runtimeExecutor = null;
  if (pool) {
    await pool.end();
  }
}
