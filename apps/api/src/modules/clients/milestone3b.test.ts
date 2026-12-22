import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { ClientsService } from './clients.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m3b',
  email: 'admin@local.test',
  fullName: 'Admin Tester',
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

const makeClientUser = (id: number, role: 'client_admin' | 'client_sdr', clientId: number): AuthUser => ({
  id,
  username: `${role}_${id}`,
  email: `${role}@client.test`,
  fullName: `Client ${role}`,
  role,
  rawRole: role,
  permissions: ['dashboard.client', 'clients.billing.page', 'clients.users.manage'],
  employeeId: null,
  department: null,
  designation: null,
  jobTitle: null,
  profilePic: null,
  clientId,
  vendorId: null,
});

describe('Milestone 3B — Client Management, Contacts, Portal Users, Ownership & Billing', () => {
  after(async () => {
    await closePool();
  });

  it('enforces client_admin and client_sdr isolation & billing read-only rule', async () => {
    const svc = new ClientsService();
    const client1Admin = makeClientUser(990001, 'client_admin', 100);
    const client1Sdr = makeClientUser(990002, 'client_sdr', 100);

    // Cross-client access denied
    await assert.rejects(
      () => svc.getClientById(200, client1Admin),
      (e: unknown) => e instanceof ForbiddenException,
    );
    await assert.rejects(
      () => svc.upsertBillingProfile(200, { billingName: 'X' }, client1Admin),
      (e: unknown) => e instanceof ForbiddenException,
    );
    await assert.rejects(
      () => svc.createClientUser(200, { username: 'u', fullName: 'U', email: 'u@x.com', role: 'client_sdr' }, client1Admin),
      (e: unknown) => e instanceof ForbiddenException,
    );

    // client_sdr is read-only on billing profile even for own client
    await assert.rejects(
      () => svc.upsertBillingProfile(100, { billingName: 'Read Only Fail' }, client1Sdr),
      (e: unknown) => e instanceof ForbiddenException,
    );

    // client_sdr cannot create or edit internal clients
    await assert.rejects(
      () => svc.saveClient(null, { clientCode: 'DFB-TST-0001', name: 'Fail' }, client1Sdr),
      (e: unknown) => e instanceof ForbiddenException,
    );

    // Lower-level / non-client-manager internal roles (operations_manager, sdr, qa_director) cannot view client names or probe duplicates
    for (const r of ['operations_manager', 'sdr', 'qa_director'] as const) {
      const nonMgr: AuthUser = {
        ...adminActor,
        id: 990100,
        role: r,
        rawRole: r,
        permissions: ['clients.access', 'campaigns.view', 'leads.view'],
      };
      await assert.rejects(() => svc.listClients(nonMgr), (e: unknown) => e instanceof ForbiddenException);
      await assert.rejects(() => svc.getClientById(100, nonMgr), (e: unknown) => e instanceof ForbiddenException);
      await assert.rejects(
        () => svc.findDuplicateClients('Acme', 'acme.com', 0, nonMgr),
        (e: unknown) => e instanceof ForbiddenException,
      );
      await assert.rejects(
        () => svc.getClientCampaigns(100, nonMgr),
        (e: unknown) => e instanceof ForbiddenException,
      );
      await assert.rejects(
        () => svc.getClientLeads(100, nonMgr),
        (e: unknown) => e instanceof ForbiddenException,
      );
    }
  });

  it('verifies full controlled lifecycle: client + tags -> duplicate -> contact -> portal user -> ownership -> billing -> cleanup', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const svc = new ClientsService();
    const pool = getPool();
    const suffix = Date.now();
    const clientCode = `DFB-M3B-${String(suffix).slice(-4)}`;
    const clientName = `M3B Synthetic Client ${suffix}`;

    const list = await svc.listClients(adminActor);
    assert.ok(list.total >= 0);

    const created = await svc.saveClient(
      null,
      {
        clientCode,
        name: clientName,
        website: `https://www.m3b-${suffix}.example.test`,
        industry: 'Technology',
        country: 'USA',
        tags: `M3BTagA-${suffix}, M3BTagB-${suffix}`,
        notes: 'Synthetic M3B test client',
      },
      adminActor,
    );
    assert.ok(created.id > 0);

    let createdUserId = 0;
    try {
      // Duplicate client code rejected
      await assert.rejects(
        () => svc.saveClient(null, { clientCode, name: 'Other' }, adminActor),
        (e: unknown) => e instanceof ConflictException,
      );

      // Duplicate name/domain detected
      const dups = await svc.findDuplicateClients(clientName, `m3b-${suffix}.example.test`);
      assert.ok(dups.some((d) => Number(d.id) === created.id));

      // Add & update contact
      const ct = await svc.addContact(
        created.id,
        { name: 'Alice Contact', email: `alice@${suffix}.test`, phone: '555-0100', title: 'VP' },
        adminActor,
      );
      assert.ok(ct.id > 0);
      await svc.updateContact(created.id, ct.id, { name: 'Alice Updated', title: 'SVP' }, adminActor);

      // Create client_sdr user + toggle active
      await assert.rejects(
        () =>
          svc.createClientUser(
            created.id,
            { username: `bad_${suffix}`, fullName: 'Bad', email: 'bad@x.test', role: 'admin' },
            adminActor,
          ),
        (e: unknown) => e instanceof BadRequestException,
      );
      const cu = await svc.createClientUser(
        created.id,
        {
          username: `m3b_sdr_${suffix}`,
          fullName: 'M3B Client SDR',
          email: `sdr_${suffix}@example.test`,
          role: 'client_sdr',
          isActive: true,
        },
        adminActor,
      );
      createdUserId = cu.id;
      assert.ok(createdUserId > 0);
      await svc.setClientUserActive(created.id, createdUserId, false, adminActor);

      // Ownership assignment using an existing active user id
      const [uRows] = await pool.query('SELECT id FROM users WHERE is_active = 1 ORDER BY id ASC LIMIT 1');
      const validOwnerId = (uRows as Array<{ id: number }>)[0]?.id || createdUserId;
      await svc.updateClientOwnership(created.id, validOwnerId, null, adminActor);

      // Billing profile upsert by client_admin of this client
      const ownClientAdmin = makeClientUser(990003, 'client_admin', created.id);
      await svc.upsertBillingProfile(
        created.id,
        {
          billingName: 'M3B Billing LLC',
          billingEmail: `billing_${suffix}@example.test`,
          taxId: 'TAX-12345',
        },
        ownClientAdmin,
      );

      // Detail check confirms all linked entities
      const detail = await svc.getClientById(created.id, ownClientAdmin);
      assert.equal(detail.contacts.length, 1);
      assert.equal(String(detail.contacts[0].name), 'Alice Updated');
      assert.equal(detail.users.length, 1);
      assert.equal(String(detail.billing?.billingName), 'M3B Billing LLC');
      assert.equal(Number(detail.client.ownerId), validOwnerId);
    } finally {
      await pool.query('DELETE FROM client_billing_profiles WHERE client_id = ?', [created.id]);
      await pool.query('DELETE FROM sales_client_ownership WHERE client_id = ?', [created.id]);
      await pool.query('DELETE FROM client_contacts WHERE client_id = ?', [created.id]);
      await pool.query('DELETE FROM client_tags WHERE client_id = ?', [created.id]);
      await pool.query('DELETE FROM tags WHERE name IN (?, ?)', [
        `M3BTagA-${suffix}`,
        `M3BTagB-${suffix}`,
      ]);
      if (createdUserId > 0) {
        await pool.query('DELETE FROM campaign_user_assignments WHERE user_id = ?', [createdUserId]);
        await pool.query('DELETE FROM users WHERE id = ?', [createdUserId]);
      }
      await pool.query('DELETE FROM clients WHERE id = ?', [created.id]);
    }
  });
});
