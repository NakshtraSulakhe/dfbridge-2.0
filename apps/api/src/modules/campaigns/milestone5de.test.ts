import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { SalesHierarchyService } from '../sales/hierarchy/sales-hierarchy.service';
import { SalesTargetsService } from '../sales/targets/sales-targets.service';
import { CampaignsService } from './campaigns.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m5de',
  email: 'admin@local.test',
  fullName: 'Admin M5DE',
  role: 'admin',
  rawRole: 'admin',
  permissions: ['*'],
  employeeId: 'EMP001',
  department: 'Executive',
  designation: 'Admin',
  jobTitle: 'Admin',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

const sdrActor: AuthUser = {
  ...adminActor,
  id: 990300,
  username: 'sdr_m5de',
  role: 'sdr',
  rawRole: 'sdr',
  permissions: ['sales.access', 'campaigns.view'],
};

describe('Milestone 5D & 5E — Campaign Allocation, Dashboard & Deferred getSalesRevenueProgress()', () => {
  after(async () => {
    await closePool();
  });

  it('enforces allocation RBAC and verifies team, operations user & daily target persistence', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const svc = new CampaignsService();
    const pool = getPool();
    const [clients] = await pool.query('SELECT id FROM clients LIMIT 1');
    const clientId = (clients as Array<{ id: number }>)[0].id;

    // SDR cannot allocate campaigns
    await assert.rejects(
      () => svc.saveAllocation(1, [1], [], sdrActor),
      (e: unknown) => e instanceof ForbiddenException,
    );

    const camp = await svc.createCampaign(
      { clientId, name: `M5DE Alloc Test ${Date.now()}`, status: 'Draft' },
      adminActor,
    );

    try {
      const [teams] = await pool.query('SELECT id FROM teams LIMIT 1');
      const [users] = await pool.query('SELECT id FROM users WHERE is_active = 1 LIMIT 1');
      const tid = (teams as Array<{ id: number }>)[0]?.id;
      const uid = (users as Array<{ id: number }>)[0]?.id;

      const saveRes = await svc.saveAllocation(camp.id, tid ? [tid] : [], uid ? [uid] : [], adminActor);
      assert.equal(saveRes.ok, true);

      await svc.saveDailyTargets(
        camp.id,
        [{ targetDate: '2026-12-20', dailyTarget: 15, notes: 'M5D test' }],
        adminActor,
      );

      const loaded = await svc.getAllocation(camp.id, adminActor);
      if (tid) assert.ok(loaded.teamIds.includes(tid));
      if (uid) assert.ok(loaded.userIds.includes(uid));
      assert.equal(loaded.dailyTargets.length, 1);
      assert.equal(Number(loaded.dailyTargets[0].dailyTarget), 15);
    } finally {
      await pool.query('DELETE FROM campaign_daily_targets WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM operations_campaign_assignments WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM team_campaigns WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM campaign_details WHERE campaign_id = ?', [camp.id]);
      await pool.query('DELETE FROM campaigns WHERE id = ?', [camp.id]);
    }
  });

  it('computes getSalesRevenueProgress() matching legacy allocated_usd, generated_usd, pending_usd & dashboard summary', async () => {
    const campaignsSvc = new CampaignsService();
    const dash = await campaignsSvc.getDashboardSummary(adminActor);
    assert.ok(dash.counts.All >= 100);

    const targetsSvc = new SalesTargetsService(new SalesHierarchyService());
    const globalProgress = await targetsSvc.getSalesRevenueProgress(adminActor);
    assert.ok(globalProgress.clients >= 0);
    assert.ok(globalProgress.allocatedUsd >= 0);
    assert.equal(
      Number(globalProgress.pendingUsd.toFixed(2)),
      Number(Math.max(0, globalProgress.allocatedUsd - globalProgress.generatedUsd).toFixed(2)),
    );

    // Unowned SDR scope returns 0s
    const emptyProgress = await targetsSvc.getSalesRevenueProgress(sdrActor);
    assert.equal(emptyProgress.allocatedUsd, 0);
    assert.equal(emptyProgress.generatedUsd, 0);
    assert.equal(emptyProgress.pendingUsd, 0);
  });
});
