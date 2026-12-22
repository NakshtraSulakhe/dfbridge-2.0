import type { RowDataPacket } from 'mysql2/promise';
import { executeSql, queryRows, withTransaction } from './pool';

export interface MigrationRecord {
  version: string;
  name: string;
  checksum: string;
  applied_at: string;
}

export async function ensureMigrationTable(): Promise<void> {
  await executeSql(`
    CREATE TABLE IF NOT EXISTS schema_migrations_v2 (
      version VARCHAR(64) NOT NULL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      checksum VARCHAR(64) NOT NULL,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function getAppliedMigrations(): Promise<MigrationRecord[]> {
  await ensureMigrationTable();
  return queryRows<MigrationRecord>(
    'SELECT version, name, checksum, applied_at FROM schema_migrations_v2 ORDER BY version ASC',
  );
}

export async function recordMigration(
  version: string,
  name: string,
  checksum: string,
  statements: string[],
): Promise<void> {
  await ensureMigrationTable();
  await withTransaction(async (conn) => {
    for (const stmt of statements) {
      await executeSql(stmt, [], conn);
    }
    await executeSql(
      'INSERT INTO schema_migrations_v2 (version, name, checksum) VALUES (?, ?, ?)',
      [version, name, checksum],
      conn,
    );
  });
}
