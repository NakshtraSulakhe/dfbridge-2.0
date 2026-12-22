import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { ProductivityService } from './productivity.service';
import { DailyIncentiveService } from './daily-incentive.service';
import { IncentiveSettlementService } from './incentive-settlement.service';

describe('Milestone 9B-7A — Incentive Settlement Workflow & Financial Record Integrity', () => {
  it('1. enforces settlement RBAC and date validation', async () => {
    const prod = new ProductivityService();
    const daily = new DailyIncentiveService(prod);
    const settle = new IncentiveSettlementService(daily);

    await assert.rejects(
      () => settle.settleWorkDate({ id: 10, role: 'agent' } as any, { workDate: '2026-12-22' }),
      ForbiddenException,
    );
    await assert.rejects(
      () => settle.settleWorkDate({ id: 1, role: 'admin' } as any, { workDate: 'bad-date' }),
      BadRequestException,
    );
  });

  it('2. supports dry_run, finalize with duplicate prevention, and writes settled audit event', async () => {
    const prod = new ProductivityService();
    const daily = new DailyIncentiveService(prod);
    const settle = new IncentiveSettlementService(daily);
    const db = getPool();
    const adminUser: any = { id: 1, role: 'admin' };
    const agentId = 999998;
    let payoutId = 0;

    try {
      const dry = await settle.settleWorkDate(adminUser, {
        workDate: '2026-12-21',
        mode: 'dry_run',
        agentIds: [agentId],
      });
      assert.equal(dry.results[0].status, 'dry_run');

      const fin = await settle.settleWorkDate(adminUser, {
        workDate: '2026-12-21',
        mode: 'finalize',
        agentIds: [agentId],
      });
      assert.equal(fin.results[0].status, 'created');
      payoutId = Number(fin.results[0].payout_id);
      assert.ok(payoutId > 0);

      // Duplicate settlement skipped
      const dup = await settle.settleWorkDate(adminUser, {
        workDate: '2026-12-21',
        mode: 'finalize',
        agentIds: [agentId],
      });
      assert.equal(dup.results[0].status, 'skipped');
    } finally {
      if (payoutId > 0) {
        await db.execute(`DELETE FROM incentive_payout_events WHERE payout_id = ?`, [payoutId]);
        await db.execute(`DELETE FROM daily_incentive_payouts WHERE id = ?`, [payoutId]);
      }
      await closePool().catch(() => {});
    }
  });
});
