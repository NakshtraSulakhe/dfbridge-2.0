import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool } from '@dfbridge/database';
import { IncentiveHistoryService } from './incentive-history.service';

describe('Milestone 9B-5 — Incentive History, Status & Calculation Records', () => {
  it('1. returns historical incentive summary and items for authorized admin', async () => {
    const service = new IncentiveHistoryService();
    const adminUser: any = { id: 1, role: 'admin' };

    const res = await service.getHistory(adminUser, {
      from: '2020-01-01',
      to: '2026-12-31',
      limit: 10,
    });
    assert.ok(typeof res.summary.total_records === 'number');
    assert.ok(Array.isArray(res.items));
    assert.ok(res.items.length <= 10);
  });

  it('2. enforces own-record scoping for agents and rejects cross-agent IDOR', async () => {
    const service = new IncentiveHistoryService();
    const adminUser: any = { id: 1, role: 'admin' };
    const agentUser: any = { id: 999998, role: 'agent' };

    // Agent requesting another agent_id is forced to own id (0 records)
    const agentHist = await service.getHistory(agentUser, {
      from: '2020-01-01',
      to: '2026-12-31',
      agentId: 1,
    });
    assert.equal(agentHist.items.length, 0);

    // Missing payout
    await assert.rejects(() => service.getPayoutStatusDetail(adminUser, 999999999), NotFoundException);

    // Cross-agent IDOR on existing payout if any exists
    const adminHist = await service.getHistory(adminUser, {
      from: '2020-01-01',
      to: '2026-12-31',
      limit: 1,
    });
    if (adminHist.items.length > 0) {
      const firstId = Number(adminHist.items[0].id);
      await assert.rejects(
        () => service.getPayoutStatusDetail(agentUser, firstId),
        ForbiddenException,
      );
      const detail = await service.getPayoutStatusDetail(adminUser, firstId);
      assert.equal(Number(detail.payout.id), firstId);
      assert.ok(Array.isArray(detail.events));
    }

    await closePool().catch(() => {});
  });
});
