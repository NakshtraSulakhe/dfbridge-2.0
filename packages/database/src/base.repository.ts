import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { executeSql, getPool, queryOne, queryRows, type QueryExecutor } from './pool';

export abstract class BaseRepository {
  protected getExecutor(conn?: PoolConnection): QueryExecutor {
    return conn ?? getPool();
  }

  protected async findMany<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
    conn?: PoolConnection,
  ): Promise<T[]> {
    return queryRows<T>(sql, params, this.getExecutor(conn));
  }

  protected async findOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
    conn?: PoolConnection,
  ): Promise<T | null> {
    return queryOne<T>(sql, params, this.getExecutor(conn));
  }

  protected async execute(
    sql: string,
    params: unknown[] = [],
    conn?: PoolConnection,
  ): Promise<ResultSetHeader> {
    return executeSql(sql, params, this.getExecutor(conn));
  }
}
