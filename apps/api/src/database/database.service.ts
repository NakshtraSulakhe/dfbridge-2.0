import { Injectable } from '@nestjs/common';
import {
  checkDatabaseHealth,
  executeSql,
  getPool,
  queryRows,
  type DatabaseHealthResult,
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
} from '@dfbridge/database';
import { loadDatabaseConfig } from './database.config';

@Injectable()
export class DatabaseService {
  private readonly pool: Pool;

  constructor() {
    const cfg = loadDatabaseConfig();
    this.pool = getPool(cfg);
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
    conn?: PoolConnection,
  ): Promise<T[]> {
    return queryRows<T>(sql, params, conn ?? this.pool);
  }

  async execute(
    sql: string,
    params: unknown[] = [],
    conn?: PoolConnection,
  ): Promise<ResultSetHeader> {
    return executeSql(sql, params, conn ?? this.pool);
  }

  async getConnection(): Promise<PoolConnection> {
    return this.pool.getConnection();
  }

  async beginTransaction(): Promise<PoolConnection> {
    const conn = await this.getConnection();
    await conn.beginTransaction();
    return conn;
  }

  async commit(conn: PoolConnection): Promise<void> {
    try {
      await conn.commit();
    } finally {
      conn.release();
    }
  }

  async rollback(conn: PoolConnection): Promise<void> {
    try {
      await conn.rollback();
    } finally {
      conn.release();
    }
  }

  async checkHealth(): Promise<DatabaseHealthResult> {
    return checkDatabaseHealth(this.pool);
  }
}
