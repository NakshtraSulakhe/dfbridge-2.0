import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { ProductivityService } from './productivity.service';
import { ProductivityTargetsService } from './productivity-targets.service';

describe('Milestone 9B-2.1 — Productivity Target Parity, Security & Integrity', () => {
  it('1. enforces target creation/update authorization and input validation', async () => {
    const prodService = new ProductivityService();
    const targetsService = new ProductivityTargetsService(prodService);
    const agentUser: any = { id: 999996, role: 'agent' };
    const adminUser: any = { id: 1, role: 'admin' };

    await assert.rejects(
      () =>
        targetsService.createTarget(agentUser, {
          agent_id: 999996,
          year: 2026,
          month: 12,
          working_days: 22,
          daily_target: 10,
          monthly_target: 220,
        }),
      ForbiddenException,
    );

    await assert.rejects(
      () =>
        targetsService.createTarget(adminUser, {
          agent_id: 999996,
          year: 2026,
          month: 13,
          working_days: 22,
          daily_target: 10,
          monthly_target: 220,
        }),
      BadRequestException,
    );
  });

  it('2. supports target CRUD, cross-employee IDOR protection, and daily/monthly achievement', async () => {
    const prodService = new ProductivityService();
    const targetsService = new ProductivityTargetsService(prodService);
    const db = getPool();
    const agentId = 999996;
    let targetId = 0;

    const adminUser: any = { id: 1, role: 'admin' };
    const agentUser: any = { id: agentId, role: 'agent' };
    const otherAgent: any = { id: 999997, role: 'agent' };

    try {
      const created = await targetsService.createTarget(adminUser, {
        agent_id: agentId,
        year: 2026,
        month: 12,
        working_days: 22,
        daily_target: 10,
        monthly_target: 220,
        minimum_target: 150,
      });
      targetId = Number(created.id);
      assert.equal(created.daily_target, 10);
      assert.equal(created.monthly_target, 220);

      const updated = await targetsService.updateTarget(adminUser, targetId, {
        daily_target: 12,
        monthly_target: 264,
      });
      assert.equal(updated.daily_target, 12);

      await assert.rejects(() => targetsService.getTargetById(otherAgent, targetId), ForbiddenException);
      const own = await targetsService.getTargetById(agentUser, targetId);
      assert.equal(Number(own.id), targetId);

      await assert.rejects(() => targetsService.getTargetById(adminUser, 999999999), NotFoundException);

      const daily = await targetsService.getDailyAchievement(agentUser, agentId, '2026-12-22');
      assert.equal(daily.targetPoints, 12);
      assert.equal(daily.achievedPoints, 0);
      assert.equal(daily.remainingPoints, 12);

      const monthly = await targetsService.getMonthlyAchievement(agentUser, agentId, 2026, 12);
      assert.equal(monthly.targetPoints, 264);
      assert.equal(monthly.achievedPoints, 0);
      assert.equal(monthly.remainingPoints, 264);
    } finally {
      if (targetId > 0) {
        await db.execute(`DELETE FROM productivity_targets WHERE id = ?`, [targetId]);
      }
    }
  });

  it('3. handles zero-target employees safely without division-by-zero', async () => {
    const prodService = new ProductivityService();
    const targetsService = new ProductivityTargetsService(prodService);
    const adminUser: any = { id: 1, role: 'admin' };

    const daily = await targetsService.getDailyAchievement(adminUser, 9999999, '2026-12-22');
    assert.equal(daily.targetPoints, 0);
    assert.equal(daily.achievementPct, 0);
    assert.equal(daily.remainingPoints, 0);

    await closePool().catch(() => {});
  });
});
