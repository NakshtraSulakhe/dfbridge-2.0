import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { ProductivityService } from './productivity.service';

describe('Milestone 9B-1.1 — Scoring Engine Parity Validation', () => {
  it('1. normalizes campaign types and preserves independent FunnelTrack, MQL, and Extra Bonus tables', () => {
    const service = new ProductivityService();

    assert.equal(service.normalizeProductivityCampaignType('mql'), 'Marketing Qualified Leads');
    assert.equal(service.normalizeProductivityCampaignType('Marketing Qualified Lead'), 'Marketing Qualified Leads');
    assert.equal(service.normalizeProductivityCampaignType('bant'), 'BANT');
    assert.equal(service.normalizeProductivityCampaignType('Appointment Generation'), 'Appointment Generation');
    assert.equal(service.normalizeProductivityCampaignType('Email Marketing'), 'Email Marketing');
    assert.equal(service.normalizeProductivityCampaignType('HQL'), 'HQL');
    assert.equal(service.normalizeProductivityCampaignType('callback'), 'Call Back');
    assert.equal(service.normalizeProductivityCampaignType('UnknownType'), '');

    const cfg = service.getCampaignPointsConfig();
    assert.equal(cfg.funneltrackPoints['Email Marketing'], 0.25);
    assert.equal(cfg.funneltrackPoints['Marketing Qualified Leads'], 1.0);
    assert.equal(cfg.funneltrackPoints['HQL'], 2.0);
    assert.equal(cfg.funneltrackPoints['Call Back'], 2.0);
    assert.equal(cfg.funneltrackPoints['BANT'], 3.0);
    assert.equal(cfg.funneltrackPoints['Appointment Generation'], 5.0);

    assert.equal(service.campaignTypeMqlFactor('Marketing Qualified Leads'), 1.0);
    assert.equal(service.campaignTypeMqlFactor('BANT'), 2.5);
    assert.equal(service.campaignTypeMqlFactor('Appointment Generation'), 10.0);
    assert.ok(Math.abs(service.campaignTypeMqlFactor('Email Marketing') - 10.0 / 60.0) < 1e-9);

    assert.equal(service.extraLeadBonusAmount('Marketing Qualified Leads'), 100);
    assert.equal(service.extraLeadBonusAmount('BANT'), 250);
    assert.equal(service.extraLeadBonusAmount('Appointment Generation'), 1000);
    assert.equal(service.extraLeadBonusAmount('Email Marketing'), 0);
  });

  it('2. counts only Qualified leads within date boundaries and excludes Disqualified/Pending/Duplicate', async () => {
    const service = new ProductivityService();
    const db = getPool();
    const ts = Date.now();
    const agentId = 999995;
    const insertedIds: number[] = [];

    try {
      const [[camp]]: any = await db.query(
        `SELECT c.id FROM campaigns c INNER JOIN campaign_details d ON d.campaign_id = c.id WHERE d.campaign_type IN ('BANT', 'MQL', 'Marketing Qualified Leads') LIMIT 1`,
      );
      if (camp) {
        for (const status of ['Qualified', 'Disqualified', 'Pending', 'Duplicate']) {
          const [res]: any = await db.execute(
            `INSERT INTO leads (lead_id, campaign_id, agent_id, email, qa_status, qa_updated_at, created_at)
             VALUES (?, ?, ?, ?, ?, '2026-12-15 12:00:00', '2026-12-15 12:00:00')`,
            [`LD9B1_${status}_${ts}`, Number(camp.id), agentId, `m9b1_${status}_${ts}@example.com`, status],
          );
          insertedIds.push(Number(res.insertId));
        }

        const out = await service.computeAgentPeriodPoints(
          { id: 1, role: 'admin' } as any,
          agentId,
          '2026-12-01',
          '2026-12-31',
        );
        assert.equal(out.qualified, 1);
        assert.ok(out.points > 0);
      }
    } finally {
      for (const id of insertedIds) {
        await db.execute(`DELETE FROM leads WHERE id = ?`, [id]);
      }
    }
  });

  it('3. enforces RBAC employee & campaign scoping and rejects invalid date ranges', async () => {
    const service = new ProductivityService();
    const agentUser: any = { id: 10, role: 'agent' };

    assert.throws(() => service.assertEmployeeScope(agentUser, 99), ForbiddenException);
    service.assertEmployeeScope(agentUser, 10);

    await assert.rejects(
      () => service.getCampaignProductivity(agentUser, 1, '2026-12-01', '2026-12-22'),
      ForbiddenException,
    );

    await assert.rejects(
      () => service.computeAgentPeriodPoints({ id: 1, role: 'admin' } as any, 1, '2026-12-22', '2026-12-01'),
      BadRequestException,
    );

    await closePool().catch(() => {});
  });
});
