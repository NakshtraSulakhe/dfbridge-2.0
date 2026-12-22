import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService, type UploadedFileLike } from './lead-storage.service';
import { LeadsEntryService } from './leads-entry.service';
import { LeadsMyService } from './leads-my.service';

const baseActor: AuthUser = {
  id: 990701,
  username: 'agent1_m6b',
  email: 'agent1_m6b@local.test',
  fullName: 'Agent One M6B',
  role: 'agent',
  rawRole: 'agent',
  permissions: ['leads.entry', 'leads.my', 'leads.details.page', 'leads.view'],
  employeeId: 'EMP990701',
  department: 'Operations',
  designation: 'Agent',
  jobTitle: 'Agent',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

const agentTwoActor: AuthUser = {
  ...baseActor,
  id: 990702,
  username: 'agent2_m6b',
  fullName: 'Agent Two M6B',
};

const vendorAdminOne: AuthUser = {
  ...baseActor,
  id: 990703,
  username: 'vadmin1_m6b',
  fullName: 'Vendor Admin 1',
  role: 'vendor_admin',
  rawRole: 'vendor_admin',
  vendorId: 7701,
};

const vendorUserOne: AuthUser = {
  ...baseActor,
  id: 990704,
  username: 'vuser1_m6b',
  fullName: 'Vendor User 1',
  role: 'vendor_user',
  rawRole: 'vendor_user',
  vendorId: 7701,
};

const vendorAdminTwo: AuthUser = {
  ...baseActor,
  id: 990705,
  username: 'vadmin2_m6b',
  fullName: 'Vendor Admin 2',
  role: 'vendor_admin',
  rawRole: 'vendor_admin',
  vendorId: 7702,
};

const opsManagerActor: AuthUser = {
  ...baseActor,
  id: 990706,
  username: 'ops_m6b',
  fullName: 'Ops Manager M6B',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['leads.entry', 'leads.my', 'leads.manage', 'leads.view'],
};

describe('Milestone 6B — My Leads, Lead Details & Editing', () => {
  const createdLeadIds: number[] = [];
  const createdCampaignIds: number[] = [];
  const createdFormIds: number[] = [];
  let testClientId = 1;
  let campaignId = 0;
  let dynTableName = '';

  let agent1LeadId = 0;
  let agent2LeadId = 0;
  let vendor1UserLeadId = 0;
  let vendor1OtherLeadId = 0;

  const dynamicTableService = new DynamicTableService();
  const storageService = new LeadStorageService();
  const entryService = new LeadsEntryService(dynamicTableService, storageService);
  const myService = new LeadsMyService(dynamicTableService, storageService);

  before(async () => {
    const healthy = await checkDatabaseHealth();
    assert.equal(healthy.ok, true, 'MySQL must be healthy');
    const pool = getPool();

    const [clientRows] = await pool.query('SELECT id FROM clients ORDER BY id ASC LIMIT 1');
    testClientId = Number((clientRows as Array<{ id: number }>)[0]?.id || 1);

    const schema = {
      fields: [
        { key: 'first_name', label: 'First Name', type: 'text', required: true, visible: true },
        { key: 'last_name', label: 'Last Name', type: 'text', required: true, visible: true },
        { key: 'email', label: 'Email', type: 'email', required: true, visible: true },
        { key: 'company_name', label: 'Company Name', type: 'text', required: true, visible: true },
        {
          key: 'country',
          label: 'Country',
          type: 'select',
          required: true,
          visible: true,
          options: ['United States', 'United Kingdom', 'India'],
        },
        {
          key: 'custom_priority',
          label: 'Custom Priority',
          type: 'select',
          required: false,
          visible: true,
          options: ['High', 'Medium', 'Low'],
        },
      ],
    };

    const schemaJson = JSON.stringify(schema);
    const fp = crypto.createHash('sha256').update(schemaJson).digest('hex');
    const [formRes] = await pool.query(
      `INSERT INTO forms (name, fingerprint, schema_json, created_by, created_at)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
      ['M6B Test Form', fp, schemaJson, 1],
    );
    const formId = (formRes as { insertId: number }).insertId;
    createdFormIds.push(formId);

    const suffix = Date.now().toString(36).toUpperCase();
    const [cmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 1, 1, 1, UTC_TIMESTAMP())`,
      [`M6B Test Campaign ${suffix}`],
    );
    campaignId = (cmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(campaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Active', 'Email', 25, 100)`,
      [campaignId, testClientId, `M6BTST_${suffix}`],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP())`,
      [campaignId, formId],
    );
    for (const uid of [baseActor.id, agentTwoActor.id, vendorAdminOne.id, vendorUserOne.id]) {
      await pool.query(
        `INSERT INTO campaign_user_assignments (campaign_id, user_id) VALUES (?, ?)`,
        [campaignId, uid],
      );
    }

    const ensured = await dynamicTableService.ensureCampaignLeadTable(campaignId, schema.fields);
    dynTableName = ensured.tableName;

    // Seed Agent 1 lead (with recording)
    const rec: UploadedFileLike = {
      fieldname: 'recording',
      originalname: 'agent1-call.mp3',
      mimetype: 'audio/mpeg',
      size: 32,
      buffer: Buffer.from('ID3-m6b-agent1'),
    };
    const l1 = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Alpha',
        last_name: 'One',
        email: `alpha.one.${suffix}@m6b.test`,
        company_name: 'Alpha Corp',
        country: 'United States',
        custom_priority: 'High',
      },
      [rec],
      baseActor,
      '127.0.0.1',
    );
    agent1LeadId = l1.id;
    createdLeadIds.push(agent1LeadId);

    // Seed Agent 2 lead
    const l2 = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Beta',
        last_name: 'Two',
        email: `beta.two.${suffix}@m6b.test`,
        company_name: 'Beta Corp',
        country: 'United Kingdom',
        custom_priority: 'Low',
      },
      [],
      agentTwoActor,
      '127.0.0.1',
    );
    agent2LeadId = l2.id;
    createdLeadIds.push(agent2LeadId);

    // Seed Vendor 1 user lead & Vendor 1 other lead
    const v1 = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Vendor',
        last_name: 'UserLead',
        email: `vuser.${suffix}@m6b.test`,
        company_name: 'Vendor One Co',
        country: 'India',
      },
      [],
      vendorUserOne,
      '127.0.0.1',
    );
    vendor1UserLeadId = v1.id;
    createdLeadIds.push(vendor1UserLeadId);
    await pool.query('UPDATE leads SET vendor_id = ? WHERE id = ?', [7701, vendor1UserLeadId]);

    const v2 = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Vendor',
        last_name: 'AdminLead',
        email: `vadmin.${suffix}@m6b.test`,
        company_name: 'Vendor One Co',
        country: 'India',
      },
      [],
      vendorAdminOne,
      '127.0.0.1',
    );
    vendor1OtherLeadId = v2.id;
    createdLeadIds.push(vendor1OtherLeadId);
    await pool.query('UPDATE leads SET vendor_id = ? WHERE id = ?', [7701, vendor1OtherLeadId]);
  });

  after(async () => {
    const pool = getPool();
    try {
      if (createdLeadIds.length > 0) {
        const ph = createdLeadIds.map(() => '?').join(',');
        const [fRows] = await pool.query(
          `SELECT file_path FROM lead_files WHERE lead_id IN (${ph})`,
          createdLeadIds,
        );
        await storageService.deleteFiles((fRows as Array<{ file_path: string }>).map((r) => r.file_path));
        await pool.query(`DELETE FROM lead_files WHERE lead_id IN (${ph})`, createdLeadIds);
        await pool.query(`DELETE FROM lead_activity WHERE lead_id IN (${ph})`, createdLeadIds);
        await pool.query(`DELETE FROM form_submissions WHERE lead_id IN (${ph})`, createdLeadIds);
        await pool.query(`DELETE FROM leads WHERE id IN (${ph})`, createdLeadIds);
      }
      if (dynTableName) await pool.query(`DROP TABLE IF EXISTS \`${dynTableName}\``);
      if (createdCampaignIds.length > 0) {
        const ph = createdCampaignIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM campaign_user_assignments WHERE campaign_id IN (${ph})`, createdCampaignIds);
        await pool.query(`DELETE FROM campaign_forms WHERE campaign_id IN (${ph})`, createdCampaignIds);
        await pool.query(`DELETE FROM campaign_details WHERE campaign_id IN (${ph})`, createdCampaignIds);
        await pool.query(`DELETE FROM campaigns WHERE id IN (${ph})`, createdCampaignIds);
      }
      if (createdFormIds.length > 0) {
        const ph = createdFormIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM forms WHERE id IN (${ph})`, createdFormIds);
      }
    } finally {
      await closePool();
    }
  });

  it('scopes My Leads strictly to agent_id and enforces vendor_admin vs vendor_user rules', async () => {
    const a1List = await myService.listMyLeads(baseActor, { campaignId });
    assert.equal(a1List.items.some((i) => i.id === agent1LeadId), true);
    assert.equal(a1List.items.some((i) => i.id === agent2LeadId), false);

    const va1List = await myService.listMyLeads(vendorAdminOne, { campaignId });
    assert.equal(va1List.items.some((i) => i.id === vendor1UserLeadId), true);
    assert.equal(va1List.items.some((i) => i.id === vendor1OtherLeadId), true);
    assert.equal(va1List.items.some((i) => i.id === agent1LeadId), false);

    const vu1List = await myService.listMyLeads(vendorUserOne, { campaignId });
    assert.equal(vu1List.items.some((i) => i.id === vendor1UserLeadId), true);
    assert.equal(vu1List.items.some((i) => i.id === vendor1OtherLeadId), false);

    const va2List = await myService.listMyLeads(vendorAdminTwo, { campaignId });
    assert.equal(va2List.total, 0);
  });

  it('supports search, qa_status filter, sorting & pagination in My Leads', async () => {
    const res = await myService.listMyLeads(baseActor, {
      campaignId,
      search: 'Alpha Corp',
      qaStatus: 'Pending',
      perPage: 10,
      page: 1,
      sortBy: 'company_name',
      sortDir: 'asc',
    });
    assert.equal(res.total, 1);
    assert.equal(res.items[0].id, agent1LeadId);
  });

  it('blocks cross-agent, cross-vendor & client Pending IDOR on details and file downloads', async () => {
    await assert.rejects(
      () => myService.getLeadDetails(agent1LeadId, agentTwoActor),
      ForbiddenException,
    );
    await assert.rejects(
      () => myService.getLeadDetails(vendor1UserLeadId, vendorAdminTwo),
      ForbiddenException,
    );
    await assert.rejects(
      () => myService.getLeadDetails(vendor1OtherLeadId, vendorUserOne),
      ForbiddenException,
    );

    const clientActor: AuthUser = {
      ...baseActor,
      id: 990799,
      role: 'client_admin',
      rawRole: 'client_admin',
      clientId: testClientId,
    };
    await assert.rejects(
      () => myService.getLeadDetails(agent1LeadId, clientActor),
      ForbiddenException,
    );

    const detail = await myService.getLeadDetails(agent1LeadId, baseActor);
    assert.equal(detail.files.length, 1);
    assert.equal('file_path' in detail.files[0], false, 'Physical storage path must never be exposed');
    assert.equal(detail.activities.length, 0, 'Agent role does not see internal timeline');

    await assert.rejects(
      () => entryService.getAuthorizedLeadFile(detail.files[0].id, agentTwoActor),
      ForbiddenException,
    );

    const dl = await entryService.getAuthorizedLeadFile(detail.files[0].id, baseActor);
    const stat = await fs.stat(dl.absolutePath);
    assert.equal(stat.isFile(), true);
  });

  it('validates editable fields, select options, syncs dynamic table & replaces files cleanly', async () => {
    await assert.rejects(
      () =>
        myService.updateLead(
          agent1LeadId,
          { first_name: '' },
          [],
          [],
          baseActor,
        ),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        myService.updateLead(
          agent1LeadId,
          { custom_priority: 'InvalidTier' },
          [],
          [],
          baseActor,
        ),
      BadRequestException,
    );

    const beforeDetail = await myService.getLeadDetails(agent1LeadId, baseActor);
    const oldFileId = beforeDetail.files[0].id;

    const replacementRec: UploadedFileLike = {
      fieldname: 'recording',
      originalname: 'agent1-updated.mp3',
      mimetype: 'audio/mpeg',
      size: 40,
      buffer: Buffer.from('ID3-m6b-updated-rec'),
    };

    const updated = await myService.updateLead(
      agent1LeadId,
      {
        company_name: 'Alpha Corp Updated',
        custom_priority: 'Medium',
        lead_id: 'SHOULD_NOT_CHANGE',
        qa_status: 'Qualified',
      },
      [replacementRec],
      [oldFileId],
      baseActor,
    );

    assert.equal(updated.lead.company_name, 'Alpha Corp Updated');
    assert.equal(updated.lead.qa_status, 'Pending', 'Agent edit cannot alter qa_status');
    assert.notEqual(updated.lead.lead_id, 'SHOULD_NOT_CHANGE', 'lead_id must stay locked');
    assert.equal(updated.files.length, 1);
    assert.notEqual(updated.files[0].id, oldFileId);

    const pool = getPool();
    const [dynRows] = await pool.query(
      `SELECT company_name, custom_priority FROM \`${dynTableName}\` WHERE id = ?`,
      [agent1LeadId],
    );
    const dyn = (dynRows as Array<{ company_name: string; custom_priority: string }>)[0];
    assert.equal(dyn.company_name, 'Alpha Corp Updated');
    assert.equal(dyn.custom_priority, 'Medium');

    // Operations manager sees activity timeline
    const mgrDetail = await myService.getLeadDetails(agent1LeadId, opsManagerActor);
    assert.equal(
      mgrDetail.activities.some((a) => a.action === 'lead_updated'),
      true,
    );
  });

  it('enforces status-based edit lock when QA status is Qualified', async () => {
    const pool = getPool();
    await pool.query("UPDATE leads SET qa_status = 'Qualified' WHERE id = ?", [agent1LeadId]);

    await assert.rejects(
      () =>
        myService.updateLead(
          agent1LeadId,
          { company_name: 'Should Fail' },
          [],
          [],
          baseActor,
        ),
      ForbiddenException,
    );

    // Restore Pending for cleanup clarity
    await pool.query("UPDATE leads SET qa_status = 'Pending' WHERE id = ?", [agent1LeadId]);
  });
});
