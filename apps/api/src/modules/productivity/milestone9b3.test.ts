import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { ProductivityService } from './productivity.service';
import { DailyIncentiveService } from './daily-incentive.service';

describe('Milestone 9B-3 — Daily Incentive Calculation & Preview Engine', () => {
  it('1. marks zero-target and missing-attendance employees as ineligible with 0 incentive', async () => {
    const prod = new ProductivityService();
    const daily = new DailyIncentiveService(prod);
    const adminUser: any = { id: 1, role: 'admin' };

    const zeroRes = await daily.calculateAgentDaily(adminUser, 9999999, '2026-12-22');
    assert.equal(zeroRes.eligibility_status, 'ineligible');
    assert.equal(zeroRes.total_incentive, 0);
    assert.equal(zeroRes.attendance_status, 'Not Recorded');
    assert.equal(zeroRes.is_present, false);
  });

  it('2. enforces employee scope IDOR protection', async () => {
    const prod = new ProductivityService();
    const daily = new DailyIncentiveService(prod);
    const agentUser: any = { id: 10, role: 'agent' };

    await assert.rejects(
      () => daily.calculateAgentDaily(agentUser, 99, '2026-12-22'),
      ForbiddenException,
    );

    await closePool().catch(() => {});
  });
});
