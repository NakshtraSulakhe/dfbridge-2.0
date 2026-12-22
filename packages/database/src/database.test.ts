import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDatabaseConfigFromEnv,
  checkDatabaseHealth,
  queryRows,
  withTransaction,
  closePool,
} from './index';

describe('Database Package (mysql2/promise)', () => {
  after(async () => {
    await closePool();
  });

  it('loads default pool config without ORM', () => {
    const cfg = getDatabaseConfigFromEnv();
    assert.equal(cfg.connectionLimit, 15);
    assert.equal(cfg.maxIdle, 10);
    assert.equal(cfg.queueLimit, 100);
  });

  it('checks database health and runs parameterized query if MySQL is reachable', async () => {
    const health = await checkDatabaseHealth();
    if (!health.ok) {
      // Skip live DB assertions cleanly if local MySQL lacks credentials/database in this environment
      assert.ok(typeof health.error === 'string');
      return;
    }
    assert.equal(health.ok, true);
    const rows = await queryRows('SELECT ? + ? AS sum_val', [2, 3]);
    assert.equal(Number(rows[0]?.sum_val), 5);
  });

  it('rolls back transactions on error when MySQL is reachable', async () => {
    const health = await checkDatabaseHealth();
    if (!health.ok) return;

    await assert.rejects(async () => {
      await withTransaction(async (conn) => {
        await conn.execute('SELECT 1');
        throw new Error('Forced rollback test');
      });
    }, /Forced rollback test/);
  });
});
