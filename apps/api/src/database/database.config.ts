import type { DatabaseModuleConfig } from './database.types';

export function loadDatabaseConfig(): DatabaseModuleConfig {
  return {
    host: process.env.MYSQL_HOST || process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || process.env.DB_PORT || 3306),
    user: process.env.MYSQL_USER || process.env.DB_USER || 'root',
    password: process.env.MYSQL_PASSWORD ?? process.env.DB_PASSWORD ?? '',
    database: process.env.MYSQL_DATABASE || process.env.DB_NAME || 'leads',
    connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || process.env.DB_CONNECTION_LIMIT || 15),
    maxIdle: Number(process.env.DB_MAX_IDLE || 10),
    queueLimit: Number(process.env.DB_QUEUE_LIMIT || 100),
    slowQueryMs: Number(process.env.DB_SLOW_QUERY_MS || 250),
    queryTimeoutMs: Number(process.env.DB_QUERY_TIMEOUT_MS || 15000),
  };
}
