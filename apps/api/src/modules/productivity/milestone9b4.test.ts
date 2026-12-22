import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool } from '@dfbridge/database';
import { ProductivityService } from './productivity.service';
import { MonthlyIncentiveService } from './monthly-incentive.service';

describe('Milestone 9B-4 — Monthly Incentive Calculation & Preview Engine', () => {
  it('1. matches funneltrackComputeMonthlyIncentive slab and step-bonus math', () => {
    const prod = new ProductivityService();
    const monthly = new MonthlyIncentiveService(prod);
    const cfg = {
      slabs: [
        { min_pct: 100, amount: 2000 },
        { min_pct: 150, amount: 3500 },
        { min_pct: 200, amount: 5000 },
      ],
      above_pct: 300,
      step_pct: 25,
      step_amount: 500,
    };

    assert.equal(monthly.computeSlabIncentive(99.9, cfg), 0);
    assert.equal(monthly.computeSlabIncentive(100, cfg), 2000);
    assert.equal(monthly.computeSlabIncentive(150, cfg), 3500);
    assert.equal(monthly.computeSlabIncentive(350, cfg), 6000); // 5000 + 2 * 500
  });

  it('2. handles zero-target, invalid month, and cross-employee IDOR protection', async () => {
    const prod = new ProductivityService();
    const monthly = new MonthlyIncentiveService(prod);
    const adminUser: any = { id: 1, role: 'admin' };
    const agentUser: any = { id: 10, role: 'agent' };

    await assert.rejects(
      () => monthly.calculateAgentMonthly(adminUser, 1, '2026-13'),
      BadRequestException,
    );
    await assert.rejects(
      () => monthly.calculateAgentMonthly(agentUser, 99, '2026-12'),
      ForbiddenException,
    );

    const zeroRes = await monthly.calculateAgentMonthly(adminUser, 9999999, '2026-12');
    assert.equal(zeroRes.eligibility_status, 'ineligible');
    assert.equal(zeroRes.total_incentive, 0);

    await closePool().catch(() => {});
  });
});
