import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import { roleHasPermission } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsEntryService } from './leads-entry.service';
import {
  LEGACY_EXPORT_COLUMNS,
  LeadsExportService,
  OPS_MANAGER_ALLOWED_COLUMNS,
} from './leads-export.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m6e1',
  email: 'admin_m6e1@local.test',
  fullName: 'Admin M6E1',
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
  id: 991001,
  username: 'ops_mgr_m6e1',
  fullName: 'Ops Manager M6E1',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['leads.export', 'leads.export.page', 'leads.manage'],
};

const otherOpsActor: AuthUser = {
  ...opsManagerActor,
  id: 991002,
  username: 'ops_mgr2_m6e1',
};

describe('Milestone 6E-1 — Lead Export', () => {
  const createdLeadIds: number[] = [];
  const createdCampaignIds: number[] = [];
  const createdFormIds: number[] = [];
  const createdJobIds: string[] = [];
  let testClientId = 1;
  let campaignId = 0;
  let dynTableName = '';

  const dynamicTableService = new DynamicTableService();
  const storageService = new LeadStorageService();
  const entryService = new LeadsEntryService(dynamicTableService, storageService);
  const exportService = new LeadsExportService();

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
        { key: 'company_size', label: 'Employee Size', type: 'text', required: false, visible: true },
        { key: 'custom_budget', label: 'Annual Budget', type: 'text', required: false, visible: true },
      ],
    };

    const schemaJson = JSON.stringify(schema);
    const fp = crypto.createHash('sha256').update(schemaJson).digest('hex');
    const [formRes] = await pool.query(
      `INSERT INTO forms (name, fingerprint, schema_json, created_by, created_at)
       VALUES (?, ?, ?, 1, UTC_TIMESTAMP())`,
      ['M6E1 Test Form', fp, schemaJson],
    );
    const formId = (formRes as { insertId: number }).insertId;
    createdFormIds.push(formId);

    const suffix = Date.now().toString(36).toUpperCase();
    const [cmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 1, 1, 1, UTC_TIMESTAMP())`,
      [`M6E1 Export Campaign ${suffix}`],
    );
    campaignId = (cmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(campaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Active', 'Email', 25, 100)`,
      [campaignId, testClientId, `M6E1_${suffix}`],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP())`,
      [campaignId, formId],
    );
    const ensured = await dynamicTableService.ensureCampaignLeadTable(campaignId, schema.fields);
    dynTableName = ensured.tableName;

    const lead = await entryService.submitLead(
      campaignId,
      {
        first_name: '=CMD()',
        last_name: 'Exporter',
        email: `exp.${suffix.toLowerCase()}@m6e1.test`,
        company_name: 'Export Co',
        company_size: '1-10',
        custom_budget: '$50k-$100k',
      },
      [],
      adminActor,
      '127.0.0.1',
    );
    createdLeadIds.push(lead.id);
  });

  after(async () => {
    const pool = getPool();
    try {
      const exportRoot = path.resolve(
        process.env.EXPORT_ROOT || path.resolve(process.cwd(), 'storage', 'exports'),
      );
      for (const jid of createdJobIds) {
        await fs.unlink(path.join(exportRoot, `${jid}.csv`)).catch(() => undefined);
        await fs.unlink(path.join(exportRoot, `${jid}.json`)).catch(() => undefined);
      }
      await pool
        .query("DELETE FROM dbms_audit_logs WHERE module_source = 'm6e_lead_export' AND entity_id = ?", [
          campaignId,
        ])
        .catch(() => undefined);
      if (createdLeadIds.length > 0) {
        const ph = createdLeadIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM lead_activity WHERE lead_id IN (${ph})`, createdLeadIds);
        await pool.query(`DELETE FROM form_submissions WHERE lead_id IN (${ph})`, createdLeadIds);
        await pool.query(`DELETE FROM leads WHERE id IN (${ph})`, createdLeadIds);
      }
      if (dynTableName) await pool.query(`DROP TABLE IF EXISTS \`${dynTableName}\``);
      if (createdCampaignIds.length > 0) {
        const ph = createdCampaignIds.map(() => '?').join(',');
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

  it('enforces RBAC leads.export permissions', () => {
    assert.equal(roleHasPermission('admin', 'leads.export'), true);
    assert.equal(roleHasPermission('operations_manager', 'leads.export'), true);
    assert.equal(roleHasPermission('qa_director', 'leads.export'), true);
    assert.equal(roleHasPermission('agent', 'leads.export'), false);
    assert.equal(roleHasPermission('vendor_admin', 'leads.export'), false);
    assert.equal(roleHasPermission('client_admin', 'leads.export'), false);
  });

  it('restricts operations_manager to exactly 5 base columns and ignores restricted column requests', async () => {
    const opts = await exportService.getExportOptions(opsManagerActor);
    assert.equal(opts.is_operations_manager, true);
    assert.deepEqual(
      opts.available_columns.map((c) => c.key),
      [...OPS_MANAGER_ALLOWED_COLUMNS],
    );

    const res = await exportService.exportLeads(
      opsManagerActor,
      {
        campaignId,
        columns: ['first_name', 'last_name', 'contact_phone', 'company_size', 'email', 'qa_status'],
      },
      '127.0.0.1',
    );
    assert.equal(res.mode, 'sync');
    if (res.mode !== 'sync') return;

    assert.deepEqual(res.columns, ['email', 'qa_status']);
    const text = res.buffer.toString('utf-8').replace(/^\uFEFF/, '');
    const headerLine = text.split(/\r?\n/)[0];
    assert.equal(headerLine, 'Email,QA Status');
    assert.equal(text.includes('Form - Annual Budget'), false);
    assert.equal(text.includes('First Name'), false);
  });

  it('exports all 40 base columns + dynamic Form columns with UTF-8 BOM, ="1-10" range text, and formula neutralization', async () => {
    assert.equal(LEGACY_EXPORT_COLUMNS.length, 40);

    const res = await exportService.exportLeads(adminActor, { campaignId }, '127.0.0.1');
    assert.equal(res.mode, 'sync');
    if (res.mode !== 'sync') return;

    const raw = res.buffer.toString('utf-8');
    assert.equal(raw.startsWith('\uFEFF'), true, 'Must include UTF-8 BOM');
    assert.equal(raw.includes('Form - Annual Budget'), true);
    assert.equal(raw.includes('"=" &') || raw.includes('=""1-10""') || raw.includes('="1-10"'), true);
    assert.equal(raw.includes("'=CMD()"), true, 'Formula injection must be neutralized');
    assert.equal(raw.includes('$50k-$100k'), true);

    // Empty result returns header row only
    const emptyRes = await exportService.exportLeads(
      adminActor,
      { campaignId, search: 'NON_EXISTENT_QUERY_XYZ_999' },
      '127.0.0.1',
    );
    assert.equal(emptyRes.mode, 'sync');
    if (emptyRes.mode === 'sync') {
      assert.equal(emptyRes.row_count, 0);
      const lines = emptyRes.buffer.toString('utf-8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
      assert.equal(lines.length, 1);
    }
  });

  it('creates async export job, enforces owner-only download authorization, and logs audit trail', async () => {
    const asyncRes = await exportService.exportLeads(
      opsManagerActor,
      { campaignId, async: true },
      '127.0.0.1',
    );
    assert.equal(asyncRes.mode, 'async');
    if (asyncRes.mode !== 'async') return;
    createdJobIds.push(asyncRes.job_id);

    const dl = await exportService.downloadExportJob(asyncRes.job_id, opsManagerActor);
    assert.equal(dl.buffer.toString('utf-8').startsWith('\uFEFF'), true);

    await assert.rejects(
      () => exportService.downloadExportJob(asyncRes.job_id, otherOpsActor),
      ForbiddenException,
    );

    const pool = getPool();
    const [audits] = await pool.query(
      "SELECT action FROM dbms_audit_logs WHERE module_source = 'm6e_lead_export' AND entity_id = ?",
      [campaignId],
    );
    assert.equal((audits as unknown[]).length >= 1, true);
  });
});
