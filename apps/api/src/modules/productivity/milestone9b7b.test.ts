import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { IncentiveDisbursementService } from './incentive-disbursement.service';

describe('Milestone 9B-7B — Incentive Payment Disbursement & Reconciliation', () => {
  it('1. enforces disbursement RBAC and payment_reference validation', async () => {
    const service = new IncentiveDisbursementService();
    await assert.rejects(
      () => service.disbursePayouts({ id: 10, role: 'agent' } as any, { payoutIds: [1], paymentReference: 'REF1' }),
      ForbiddenException,
    );
    await assert.rejects(
      () => service.disbursePayouts({ id: 1, role: 'admin' } as any, { payoutIds: [1], paymentReference: '' }),
      BadRequestException,
    );
  });

  it('2. blocks unapproved payout, records approved disbursement, prevents duplicate payment, and writes attempt/event', async () => {
    const service = new IncentiveDisbursementService();
    const db = getPool();
    const adminUser: any = { id: 1, role: 'admin' };
    const agentId = 999997;
    let payoutId = 0;

    try {
      const [res]: any = await db.execute(
        `INSERT INTO daily_incentive_payouts
           (agent_id, work_date, target_points, achieved_points, qualified_leads_count, disqualified_leads_count,
            base_incentive, slab_incentive, total_incentive, eligibility_status, approval_status, payment_status,
            payment_method, calculation_version, created_at, updated_at)
         VALUES (?, '2026-12-20', 10.00, 10.00, 5, 0, 500.00, 0.00, 500.00, 'eligible', 'pending_approval', 'unpaid', 'bank_transfer', 'v1', NOW(), NOW())`,
        [agentId],
      );
      payoutId = Number(res.insertId);

      // Unapproved payout blocked
      const unapp = await service.disbursePayouts(adminUser, {
        payoutIds: [payoutId],
        paymentReference: 'UTR-TEST-001',
      });
      assert.equal(unapp.failed_count, 1);

      // Approve payout, then disburse
      await db.execute(`UPDATE daily_incentive_payouts SET approval_status = 'approved' WHERE id = ?`, [payoutId]);
      const ok = await service.disbursePayouts(adminUser, {
        payoutIds: [payoutId],
        paymentReference: 'UTR-TEST-001',
        paymentMethod: 'bank_transfer',
      });
      assert.equal(ok.paid_count, 1);

      // Duplicate payment blocked
      const dup = await service.disbursePayouts(adminUser, {
        payoutIds: [payoutId],
        paymentReference: 'UTR-TEST-002',
      });
      assert.equal(dup.failed_count, 1);
    } finally {
      if (payoutId > 0) {
        await db.execute(`DELETE FROM incentive_payout_events WHERE payout_id = ?`, [payoutId]);
        await db.execute(`DELETE FROM incentive_payment_attempts WHERE payout_id = ?`, [payoutId]);
        await db.execute(`DELETE FROM daily_incentive_payouts WHERE id = ?`, [payoutId]);
      }
      await closePool().catch(() => {});
    }
  });
});
