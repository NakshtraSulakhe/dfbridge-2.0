import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { IncentiveReportsService } from './incentive-reports.service';

describe('Milestone 9C — Incentive Reports & Beneficiary Management', () => {
  it('1. enforces report RBAC and month validation', async () => {
    const service = new IncentiveReportsService();
    await assert.rejects(
      () => service.getMonthlyPayrollReconciliation({ id: 10, role: 'agent' } as any, '2026-12'),
      ForbiddenException,
    );
    await assert.rejects(
      () => service.getMonthlyPayrollReconciliation({ id: 1, role: 'admin' } as any, '2026-99'),
      BadRequestException,
    );

    const res = await service.getMonthlyPayrollReconciliation({ id: 1, role: 'admin' } as any, '2026-12');
    assert.equal(res.month, '2026-12');
    assert.ok(Array.isArray(res.agents));
  });

  it('2. masks sensitive bank/UPI beneficiary fields and enforces cross-employee IDOR protection', async () => {
    const service = new IncentiveReportsService();
    const db = getPool();
    const agentId = 999996;
    const agentUser: any = { id: agentId, role: 'agent' };
    const otherAgent: any = { id: 999997, role: 'agent' };

    try {
      await assert.rejects(() => service.getBeneficiary(otherAgent, agentId), ForbiddenException);

      const ben = await service.upsertBeneficiary(agentUser, {
        agentId,
        paymentMethod: 'bank_transfer',
        accountHolderName: 'Synthetic QA',
        bankName: 'Test Bank',
        accountNumber: '1234567890',
        ifscCode: 'TEST0001',
      });
      assert.equal(ben.bank_transfer.masked_account, '******7890');
      assert.equal((ben.bank_transfer as any).account_number, undefined);
      assert.equal((ben.bank_transfer as any).account_number_encrypted, undefined);

      const upiBen = await service.upsertBeneficiary(agentUser, {
        agentId,
        paymentMethod: 'upi',
        accountHolderName: 'Synthetic QA',
        upiId: 'testuser@okaxis',
      });
      assert.equal(upiBen.upi.masked_upi, 'te***@okaxis');
    } finally {
      await db.execute(`DELETE FROM incentive_beneficiaries WHERE user_id = ?`, [agentId]);
      await closePool().catch(() => {});
    }
  });
});
