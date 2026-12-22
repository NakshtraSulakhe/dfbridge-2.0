import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { CampaignsService } from './campaigns.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m5a',
  email: 'admin@local.test',
  fullName: 'Admin M5A',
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

const opsManagerActor: AuthUser = {
  ...adminActor,
  id: 990200,
  username: 'ops_m5a',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['campaigns.view', 'campaigns.manage'],
};

const clientActor: AuthUser = {
  ...adminActor,
  id: 990201,
  username: 'client_m5a',
  role: 'client_admin',
  rawRole: 'client_admin',
  permissions: ['campaigns.view'],
  clientId: 1,
};

describe('Milestone 5A — Campaign Management & Financial Confidentiality', () => {
  after(async () => {
    await closePool();
  });

  it('blocks external client/vendor portals and hides confidential CPL/clientName from non-financial roles', async () => {
    const svc = new CampaignsService();
    await assert.rejects(
      () => svc.listCampaigns(clientActor, {}),
      (e: unknown) => e instanceof ForbiddenException,
    );

    const opsList = await svc.listCampaigns(opsManagerActor, { page: 1, perPage: 5 });
    assert.equal(opsList.canViewFinancials, false);
    for (const row of opsList.items) {
      assert.equal(row.cpl, null);
      assert.equal(row.cplCurrency, null);
      assert.equal(row.clientName, null);
    }

    // SDR and Agent roles cannot create, update status, or add notes
    const sdrActor: AuthUser = { ...opsManagerActor, id: 990202, role: 'sdr', rawRole: 'sdr', permissions: ['campaigns.view'] };
    await assert.rejects(
      () => svc.createCampaign({ clientId: 1, name: 'SDR Fail' }, sdrActor),
      (e: unknown) => e instanceof ForbiddenException,
    );
    await assert.rejects(
      () => svc.setCampaignStatus(1, 'Active', sdrActor),
      (e: unknown) => e instanceof ForbiddenException,
    );
    await assert.rejects(
      () => svc.addCampaignNote(1, 'SDR Fail Note', sdrActor),
      (e: unknown) => e instanceof ForbiddenException,
    );
  });

  it('verifies TG-* code generation, Live-without-form block, financial stripping for ops, and cleanup', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const svc = new CampaignsService();
    const pool = getPool();
    const [clients] = await pool.query('SELECT id, client_code FROM clients LIMIT 1');
    const client = (clients as Array<{ id: number; client_code: string }>)[0];
    assert.ok(client?.id > 0);

    // Reject creating directly in Live status
    await assert.rejects(
      () =>
        svc.createCampaign(
          { clientId: client.id, name: 'Should Fail Live', status: 'Live' },
          adminActor,
        ),
      (e: unknown) => e instanceof BadRequestException,
    );

    const created = await svc.createCampaign(
      {
        clientId: client.id,
        name: `M5A Synthetic Campaign ${Date.now()}`,
        status: 'Draft',
        totalLeads: 100,
        cpl: 45,
        cplCurrency: 'USD',
        campaignType: 'MQL',
      },
      opsManagerActor, // ops cannot set CPL -> stripped to null
    );
    assert.ok(created.id > 0);
    assert.match(created.code, /^TG-[A-Z0-9]+-\d{3,}$/);

    try {
      const detail = await svc.getCampaignById(created.id, adminActor);
      assert.equal(detail.campaign.cpl, null); // stripped when created by ops_manager

      // Switching to Live without assigned form is blocked
      await assert.rejects(
        () => svc.setCampaignStatus(created.id, 'Live', adminActor),
        (e: unknown) => e instanceof BadRequestException,
      );

      // Switching to Active succeeds
      const act = await svc.setCampaignStatus(created.id, 'Active', adminActor);
      assert.equal(act.status, 'Active');
      assert.equal(act.active, 1);

      // Add note
      const note = await svc.addCampaignNote(created.id, 'M5A audit note', adminActor);
      assert.ok(note.id > 0);
    } finally {
      await pool.query('DELETE FROM campaign_notes WHERE campaign_id = ?', [created.id]);
      await pool.query('DELETE FROM campaign_details WHERE campaign_id = ?', [created.id]);
      await pool.query('DELETE FROM campaigns WHERE id = ?', [created.id]);
    }
  });
});
