import mysql, {
  type Pool,
  type PoolConnection,
  type PoolOptions,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit?: number;
  maxIdle?: number;
  queueLimit?: number;
  slowQueryMs?: number;
}

export interface QueryLogger {
  debug?: (msg: string, meta?: Record<string, unknown>) => void;
  warn?: (msg: string, meta?: Record<string, unknown>) => void;
  error?: (msg: string, meta?: Record<string, unknown>) => void;
}

let sharedPool: Pool | null = null;
let slowQueryThresholdMs = 250;
let logger: QueryLogger = {
  warn: (msg, meta) => console.warn(`[DB WARN] ${msg}`, meta ?? {}),
  error: (msg, meta) => console.error(`[DB ERROR] ${msg}`, meta ?? {}),
};

export function setDatabaseLogger(customLogger: QueryLogger): void {
  logger = customLogger;
}

export function getDatabaseConfigFromEnv(): DatabaseConfig {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'leads',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 15),
    maxIdle: Number(process.env.DB_MAX_IDLE || 10),
    queueLimit: Number(process.env.DB_QUEUE_LIMIT || 100),
    slowQueryMs: Number(process.env.DB_SLOW_QUERY_MS || 250),
  };
}

export function createDatabasePool(config?: Partial<DatabaseConfig>): Pool {
  const envCfg = getDatabaseConfigFromEnv();
  const merged = { ...envCfg, ...config };
  slowQueryThresholdMs = merged.slowQueryMs ?? 250;

  const poolOpts: PoolOptions = {
    host: merged.host,
    port: merged.port,
    user: merged.user,
    password: merged.password,
    database: merged.database,
    waitForConnections: true,
    connectionLimit: merged.connectionLimit ?? 15,
    maxIdle: merged.maxIdle ?? 10,
    queueLimit: merged.queueLimit ?? 100,
    timezone: 'Z',
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    namedPlaceholders: false,
  };

  return mysql.createPool(poolOpts);
}

export function getPool(config?: Partial<DatabaseConfig>): Pool {
  if (!sharedPool) {
    sharedPool = createDatabasePool(config);
  }
  return sharedPool;
}

export async function closePool(): Promise<void> {
  if (sharedPool) {
    await sharedPool.end();
    sharedPool = null;
  }
}

export type QueryExecutor = Pool | PoolConnection;

function logIfSlow(sql: string, elapsedMs: number): void {
  if (elapsedMs >= slowQueryThresholdMs) {
    logger.warn?.('Slow SQL query detected', {
      elapsedMs,
      thresholdMs: slowQueryThresholdMs,
      sql: sql.replace(/\s+/g, ' ').trim().slice(0, 300),
    });
  }
}

export async function queryRows<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  executor: QueryExecutor = getPool(),
): Promise<T[]> {
  const start = Date.now();
  try {
    const [rows] = await executor.execute<RowDataPacket[]>(sql, params as never);
    logIfSlow(sql, Date.now() - start);
    return rows as unknown as T[];
  } catch (err) {
    logger.error?.('SQL queryRows failed', {
      error: err instanceof Error ? err.message : String(err),
      sql: sql.replace(/\s+/g, ' ').trim().slice(0, 200),
    });
    throw err;
  }
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  executor: QueryExecutor = getPool(),
): Promise<T | null> {
  const rows = await queryRows<T>(sql, params, executor);
  return rows[0] ?? null;
}

export async function executeSql(
  sql: string,
  params: unknown[] = [],
  executor: QueryExecutor = getPool(),
): Promise<ResultSetHeader> {
  const start = Date.now();
  try {
    const [result] = await executor.execute<ResultSetHeader>(sql, params as never);
    logIfSlow(sql, Date.now() - start);
    return result;
  } catch (err) {
    logger.error?.('SQL executeSql failed', {
      error: err instanceof Error ? err.message : String(err),
      sql: sql.replace(/\s+/g, ' ').trim().slice(0, 200),
    });
    throw err;
  }
}

export async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>,
  pool: Pool = getPool(),
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (rbErr) {
      logger.error?.('Transaction rollback failed', {
        error: rbErr instanceof Error ? rbErr.message : String(rbErr),
      });
    }
    throw err;
  } finally {
    conn.release();
  }
}

export interface DatabaseHealthResult {
  ok: boolean;
  latencyMs: number;
  database: string;
  tableCount?: number;
  error?: string;
}

export async function checkDatabaseHealth(pool: Pool = getPool()): Promise<DatabaseHealthResult> {
  const start = Date.now();
  const cfg = getDatabaseConfigFromEnv();
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT DATABASE() AS db, COUNT(*) AS tbl_count FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE()',
    );
    const row = rows[0];
    return {
      ok: true,
      latencyMs: Date.now() - start,
      database: String(row?.db ?? cfg.database),
      tableCount: Number(row?.tbl_count ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      database: cfg.database,
      error: err instanceof Error ? err.message : 'Unknown database error',
    };
  }
}
