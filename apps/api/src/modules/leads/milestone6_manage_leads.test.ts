import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsMyService } from './leads-my.service';

const baseActor: AuthUser = {
  id: 1,
  username: 'admin_ml',
  email: 'admin_ml@local.test',
  fullName: 'Admin ML',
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

const mkActor = (overrides: Partial<AuthUser>): AuthUser => ({
  ...baseActor,
  ...overrides,
});

describe('Manage Leads — Global Visibility & Role Scoping', () => {
  const service = new LeadsMyService(new DynamicTableService(), new LeadStorageService());

  after(async () => {
    await closePool();
  });

  it('grants global visibility to admin, director, manager_director, and operations_director', async () => {
    const pool = getPool();
    const [cntRows] = await pool.query<Array<{ cnt: number } & any>>('SELECT COUNT(*) AS cnt FROM leads');
    const expectedTotal = Number(cntRows[0]?.cnt ?? 0);
    assert.ok(expectedTotal > 0);

    for (const role of ['admin', 'director', 'manager_director', 'operations_director'] as const) {
      const res = await service.listManageLeads(
        mkActor({ id: 994001, role, rawRole: role }),
        { page: 1, perPage: 10 },
      );
      assert.equal(res.scope, 'global');
      assert.ok(res.total >= expectedTotal);
      assert.equal(res.items.length, 10);
    }
  });

  it('restricts sdr, operations_manager, agent, and vendor_admin to their legacy scopes (search & pagination cannot bypass)', async () => {
    const pool = getPool();
    const [cntRows] = await pool.query<Array<{ cnt: number } & any>>('SELECT COUNT(*) AS cnt FROM leads');
    const totalAll = Number(cntRows[0]?.cnt ?? 0);

    for (const role of ['sdr', 'operations_manager', 'agent'] as const) {
      const res = await service.listManageLeads(
        mkActor({ id: 994999, role, rawRole: role }),
        { page: 1, perPage: 10, search: '@' },
      );
      assert.equal(res.scope, 'restricted');
      assert.equal(res.total, 0);
      assert.ok(res.total < totalAll);
    }

    const vendorEmpty = await service.listManageLeads(
      mkActor({ id: 994998, role: 'vendor_admin', rawRole: 'vendor_admin', vendorId: 999999 }),
      { page: 1, perPage: 10 },
    );
    assert.equal(vendorEmpty.scope, 'restricted');
    assert.equal(vendorEmpty.total, 0);

    // My Leads remains strictly scoped for non-admin
    const myLeadsOps = await service.listMyLeads(
      mkActor({ id: 994999, role: 'operations_director', rawRole: 'operations_director' }),
      { page: 1, perPage: 10 },
    );
    assert.equal(myLeadsOps.total, 0);
  });

  it('rejects cross-client and cross-vendor IDOR on lead details', async () => {
    const pool = getPool();
    const [sampleRows] = await pool.query<Array<{ id: number } & any>>(
      'SELECT id FROM leads ORDER BY id DESC LIMIT 1',
    );
    const leadId = Number(sampleRows[0].id);

    await assert.rejects(
      () =>
        service.getLeadDetails(
          leadId,
          mkActor({ id: 994997, role: 'client_admin', rawRole: 'client_admin', clientId: 999999 }),
        ),
      ForbiddenException,
    );

    await assert.rejects(
      () =>
        service.getLeadDetails(
          leadId,
          mkActor({ id: 994996, role: 'vendor_admin', rawRole: 'vendor_admin', vendorId: 999999 }),
        ),
      ForbiddenException,
    );
  });
});
