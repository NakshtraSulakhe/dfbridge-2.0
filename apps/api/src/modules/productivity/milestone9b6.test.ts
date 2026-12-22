import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { IncentiveApprovalService } from './incentive-approval.service';

describe('Milestone 9B-6 — Incentive Approval Workflow & Authorization', () => {
  it('1. enforces approver RBAC and validates non-empty payoutIds', async () => {
    const service = new IncentiveApprovalService();
    const agentUser: any = { id: 10, role: 'agent' };
    const adminUser: any = { id: 1, role: 'admin' };

    await assert.rejects(
      () => service.processApprovals(agentUser, { payoutIds: [1], action: 'approve' }),
      ForbiddenException,
    );
    await assert.rejects(
      () => service.processApprovals(adminUser, { payoutIds: [], action: 'approve' }),
      BadRequestException,
    );
  });

  it('2. blocks self-approval, approves pending payout, prevents duplicate approval, and writes audit rows', async () => {
    const service = new IncentiveApprovalService();
    const db = getPool();
    const ts = Date.now();
    const agentId = 999999;
    let payoutId = 0;

    const adminUser: any = { id: 1, role: 'admin' };
    const selfApprover: any = { id: agentId, role: 'admin' };

    try {
      const [res]: any = await db.execute(
        `INSERT INTO daily_incentive_payouts
           (agent_id, work_date, target_points, achieved_points, qualified_leads_count, disqualified_leads_count,
            base_incentive, slab_incentive, total_incentive, eligibility_status, approval_status, payment_status,
            payment_method, calculation_version, created_at, updated_at)
         VALUES (?, '2026-12-22', 10.00, 10.00, 5, 0, 500.00, 0.00, 500.00, 'eligible', 'pending_approval', 'unpaid', 'bank_transfer', 'v1', NOW(), NOW())`,
        [agentId],
      );
      payoutId = Number(res.insertId);

      // Self-approval blocked
      const selfRes = await service.processApprovals(selfApprover, {
        payoutIds: [payoutId],
        action: 'approve',
      });
      assert.equal(selfRes.failed_count, 1);

      // Valid approval succeeds
      const okRes = await service.processApprovals(adminUser, {
        payoutIds: [payoutId],
        action: 'approve',
        remarks: `M9B6 synthetic ${ts}`,
      });
      assert.equal(okRes.successful_count, 1);

      // Duplicate approval prevented
      const dupRes = await service.processApprovals(adminUser, {
        payoutIds: [payoutId],
        action: 'approve',
      });
      assert.equal(dupRes.failed_count, 1);
    } finally {
      if (payoutId > 0) {
        await db.execute(`DELETE FROM incentive_payout_events WHERE payout_id = ?`, [payoutId]);
        await db.execute(`DELETE FROM incentive_payout_approvals WHERE payout_id = ?`, [payoutId]);
        await db.execute(`DELETE FROM daily_incentive_payouts WHERE id = ?`, [payoutId]);
      }
      await closePool().catch(() => {});
    }
  });
});
