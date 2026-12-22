import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import { roleHasPermission } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService, type UploadedFileLike } from './lead-storage.service';
import {
  LeadsEntryService,
  dfNormalizeDuplicateValue,
  valueInAllowedOptions,
} from './leads-entry.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m6a',
  email: 'admin_m6a@local.test',
  fullName: 'Admin M6A',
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

const assignedAgentActor: AuthUser = {
  ...adminActor,
  id: 990601,
  username: 'agent_m6a_assigned',
  fullName: 'Assigned Agent M6A',
  role: 'agent',
  rawRole: 'agent',
  permissions: ['leads.entry', 'leads.entry.page', 'leads.my'],
};

const unassignedAgentActor: AuthUser = {
  ...adminActor,
  id: 990602,
  username: 'agent_m6a_unassigned',
  fullName: 'Unassigned Agent M6A',
  role: 'agent',
  rawRole: 'agent',
  permissions: ['leads.entry', 'leads.entry.page', 'leads.my'],
};

const opsManagerActor: AuthUser = {
  ...adminActor,
  id: 990603,
  username: 'ops_mgr_m6a',
  fullName: 'Ops Manager M6A',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['leads.entry', 'leads.manage', 'leads.view'],
};

describe('Milestone 6A — Agent Lead Entry', () => {
  const createdLeadIds: number[] = [];
  const createdCampaignIds: number[] = [];
  const createdFormIds: number[] = [];
  let testClientId = 0;
  let activeCampaignId = 0;
  let pausedCampaignId = 0;
  let dynTableName = '';
  let pausedTableName = '';

  const dynamicTableService = new DynamicTableService();
  const storageService = new LeadStorageService();
  const entryService = new LeadsEntryService(dynamicTableService, storageService);

  before(async () => {
    const healthy = await checkDatabaseHealth();
    assert.equal(healthy.ok, true, 'MySQL connection must be healthy');

    const pool = getPool();

    // Find an existing client ID (read-only) so we don't pollute clients table
    const [clientRows] = await pool.query('SELECT id FROM clients ORDER BY id ASC LIMIT 1');
    testClientId = Number((clientRows as Array<{ id: number }>)[0]?.id || 1);

    // Create synthetic test form
    const schema = {
      fields: [
        { key: 'first_name', label: 'First Name', type: 'text', required: true, visible: true },
        { key: 'last_name', label: 'Last Name', type: 'text', required: true, visible: true },
        {
          key: 'email',
          label: 'Work Email',
          type: 'email',
          required: true,
          visible: true,
          duplicate_check: true,
          accepted_duplicates: 0,
        },
        {
          key: 'company_name',
          label: 'Company Name',
          type: 'text',
          required: true,
          visible: true,
        },
        {
          key: 'company_website',
          label: 'Company Website',
          type: 'url',
          required: false,
          visible: true,
        },
        {
          key: 'country',
          label: 'Country',
          type: 'select',
          required: true,
          visible: true,
          options: ['United States', 'United Kingdom', 'India'],
        },
        {
          key: 'custom_budget_tier',
          label: 'Budget Tier',
          type: 'text',
          required: false,
          visible: true,
        },
        {
          key: 'supporting_doc',
          label: 'Supporting Doc',
          type: 'file',
          required: false,
          visible: true,
        },
      ],
    };

    const schemaJson = JSON.stringify(schema);
    const fingerprint = crypto.createHash('sha256').update(schemaJson).digest('hex');
    const [formRes] = await pool.query(
      `INSERT INTO forms (name, fingerprint, schema_json, created_by, created_at)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
      ['M6A Test Form', fingerprint, schemaJson, 1],
    );
    const formId = (formRes as { insertId: number }).insertId;
    createdFormIds.push(formId);

    // Create synthetic Active campaign
    const codeSuffix = Date.now().toString(36).toUpperCase();
    const activeCode = `M6ATST_${codeSuffix}`;
    const [cmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 1, ?, ?, UTC_TIMESTAMP())`,
      [`M6A Test Campaign ${codeSuffix}`, 1, 1],
    );
    activeCampaignId = (cmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(activeCampaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Active', 'Email', 25, 100)`,
      [activeCampaignId, testClientId, activeCode],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP())`,
      [activeCampaignId, formId, 1],
    );
    await pool.query(
      `INSERT INTO campaign_user_assignments (campaign_id, user_id) VALUES (?, ?)`,
      [activeCampaignId, assignedAgentActor.id],
    );

    const ensuredActive = await dynamicTableService.ensureCampaignLeadTable(
      activeCampaignId,
      schema.fields,
    );
    dynTableName = ensuredActive.tableName;

    // Create synthetic Paused campaign
    const pausedCode = `M6APAU_${codeSuffix}`;
    const [pCmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 0, ?, ?, UTC_TIMESTAMP())`,
      [`M6A Paused Campaign ${codeSuffix}`, 1, 1],
    );
    pausedCampaignId = (pCmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(pausedCampaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Paused', 'Email', 25, 100)`,
      [pausedCampaignId, testClientId, pausedCode],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP())`,
      [pausedCampaignId, formId, 1],
    );
    await pool.query(
      `INSERT INTO campaign_user_assignments (campaign_id, user_id) VALUES (?, ?)`,
      [pausedCampaignId, assignedAgentActor.id],
    );
    const ensuredPaused = await dynamicTableService.ensureCampaignLeadTable(
      pausedCampaignId,
      schema.fields,
    );
    pausedTableName = ensuredPaused.tableName;
  });

  after(async () => {
    const pool = getPool();
    try {
      if (createdLeadIds.length > 0) {
        const placeholders = createdLeadIds.map(() => '?').join(',');
        const [fileRows] = await pool.query(
          `SELECT file_path FROM lead_files WHERE lead_id IN (${placeholders})`,
          createdLeadIds,
        );
        const relPaths = (fileRows as Array<{ file_path: string }>).map((r) => r.file_path);
        await storageService.deleteFiles(relPaths);

        await pool.query(`DELETE FROM lead_files WHERE lead_id IN (${placeholders})`, createdLeadIds);
        await pool.query(
          `DELETE FROM lead_activity WHERE lead_id IN (${placeholders})`,
          createdLeadIds,
        );
        await pool.query(
          `DELETE FROM form_submissions WHERE lead_id IN (${placeholders})`,
          createdLeadIds,
        );
        await pool.query(`DELETE FROM leads WHERE id IN (${placeholders})`, createdLeadIds);
      }

      if (dynTableName) {
        await pool.query(`DROP TABLE IF EXISTS \`${dynTableName}\``);
      }
      if (pausedTableName) {
        await pool.query(`DROP TABLE IF EXISTS \`${pausedTableName}\``);
      }

      if (createdCampaignIds.length > 0) {
        const ph = createdCampaignIds.map(() => '?').join(',');
        await pool.query(
          `DELETE FROM campaign_user_assignments WHERE campaign_id IN (${ph})`,
          createdCampaignIds,
        );
        await pool.query(
          `DELETE FROM campaign_forms WHERE campaign_id IN (${ph})`,
          createdCampaignIds,
        );
        await pool.query(
          `DELETE FROM campaign_details WHERE campaign_id IN (${ph})`,
          createdCampaignIds,
        );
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

  it('enforces RBAC permission matrix for leads.entry', () => {
    assert.equal(roleHasPermission('agent', 'leads.entry'), true);
    assert.equal(roleHasPermission('operations_manager', 'leads.entry'), true);
    assert.equal(roleHasPermission('admin', 'leads.entry'), true);
    assert.equal(roleHasPermission('sdr', 'leads.entry'), false);
    assert.equal(roleHasPermission('client_admin', 'leads.entry'), false);
  });

  it('normalizes duplicate values and validates select options like legacy PHP', () => {
    assert.equal(
      dfNormalizeDuplicateValue('phone', 'phone', '+1 (415) 555-0199'),
      '14155550199',
    );
    assert.equal(
      dfNormalizeDuplicateValue('email', 'email', '  Alice.Smith@Example.COM '),
      'alice.smith@example.com',
    );
    assert.equal(
      dfNormalizeDuplicateValue('company_website', 'url', 'https://www.AcmeCorp.io/about'),
      'acmecorp.io',
    );
    assert.equal(
      valueInAllowedOptions('United States', ['United States', 'United Kingdom']),
      true,
    );
    assert.equal(
      valueInAllowedOptions('Mars', ['United States', 'United Kingdom']),
      false,
    );
  });

  it('scopes campaigns to assigned users and rejects Paused campaigns & unassigned agents', async () => {
    const assignedList = await entryService.listAuthorizedEntryCampaigns(assignedAgentActor);
    assert.equal(
      assignedList.some((c) => c.id === activeCampaignId),
      true,
      'Assigned agent should see Active test campaign',
    );
    assert.equal(
      assignedList.some((c) => c.id === pausedCampaignId),
      false,
      'Paused campaign must not appear in entry campaigns',
    );

    const unassignedList = await entryService.listAuthorizedEntryCampaigns(unassignedAgentActor);
    assert.equal(
      unassignedList.some((c) => c.id === activeCampaignId),
      false,
      'Unassigned agent must not see unassigned campaign',
    );

    await assert.rejects(
      () => entryService.getCampaignEntryForm(activeCampaignId, unassignedAgentActor),
      ForbiddenException,
    );

    await assert.rejects(
      () => entryService.getCampaignEntryForm(pausedCampaignId, assignedAgentActor),
      BadRequestException,
    );

    const opsList = await entryService.listAuthorizedEntryCampaigns(opsManagerActor);
    assert.equal(
      opsList.some((c) => c.id === activeCampaignId),
      true,
      'Privileged operations_manager can access Active campaign',
    );
  });

  it('rejects invalid select options, missing required fields, and invalid file types', async () => {
    await assert.rejects(
      () =>
        entryService.submitLead(
          activeCampaignId,
          { first_name: 'OnlyFirst' },
          [],
          assignedAgentActor,
          '127.0.0.1',
        ),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        entryService.submitLead(
          activeCampaignId,
          {
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@m6a-invalid-opt.test',
            company_name: 'Acme',
            country: 'InvalidCountry',
          },
          [],
          assignedAgentActor,
          '127.0.0.1',
        ),
      BadRequestException,
    );

    const badRec: UploadedFileLike = {
      fieldname: 'recording',
      originalname: 'malware.exe',
      mimetype: 'application/octet-stream',
      size: 128,
      buffer: Buffer.from('not-audio'),
    };

    await assert.rejects(
      () =>
        entryService.submitLead(
          activeCampaignId,
          {
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@m6a-bad-rec.test',
            company_name: 'Acme',
            country: 'United States',
          },
          [badRec],
          assignedAgentActor,
          '127.0.0.1',
        ),
      BadRequestException,
    );
  });

  it('persists lead across all 4 tables + lead_files, enforces duplicate limit, and allows authorized download', async () => {
    const recFile: UploadedFileLike = {
      fieldname: 'recording',
      originalname: 'call-sample.mp3',
      mimetype: 'audio/mpeg',
      size: 64,
      buffer: Buffer.from('ID3-test-audio-data'),
    };
    const docFile: UploadedFileLike = {
      fieldname: 'file_supporting_doc',
      originalname: 'notes.txt',
      mimetype: 'text/plain',
      size: 24,
      buffer: Buffer.from('supporting lead document'),
    };

    const created = await entryService.submitLead(
      activeCampaignId,
      {
        'cf[first_name]': 'Alice',
        'cf[last_name]': 'Vance',
        email: 'alice.vance@m6a-unique-1.test',
        company_name: 'Vance Industries',
        company_website: 'https://www.vance-ind.test',
        country: 'United States',
        custom_budget_tier: 'Enterprise',
      },
      [recFile, docFile],
      assignedAgentActor,
      '10.0.0.15',
    );

    createdLeadIds.push(created.id);
    assert.match(created.lead_id, /^LD\d{8}[A-F0-9]{6}$/);
    assert.equal(created.files.length, 2);

    const pool = getPool();
    const [leadRows] = await pool.query('SELECT * FROM leads WHERE id = ?', [created.id]);
    assert.equal((leadRows as unknown[]).length, 1);

    const [subRows] = await pool.query('SELECT * FROM form_submissions WHERE lead_id = ?', [
      created.id,
    ]);
    assert.equal((subRows as unknown[]).length, 1);

    const [actRows] = await pool.query('SELECT * FROM lead_activity WHERE lead_id = ?', [
      created.id,
    ]);
    assert.equal((actRows as unknown[]).length, 1);

    const [dynRows] = await pool.query(
      `SELECT * FROM \`${dynTableName}\` WHERE lead_code = ?`,
      [created.lead_id],
    );
    assert.equal((dynRows as Array<{ custom_budget_tier?: string }>).length, 1);
    assert.equal(
      (dynRows as Array<{ custom_budget_tier?: string }>)[0].custom_budget_tier,
      'Enterprise',
    );

    // Authorized file download succeeds; unassigned agent is blocked
    const dl = await entryService.getAuthorizedLeadFile(created.files[0].id, assignedAgentActor);
    const stat = await fs.stat(dl.absolutePath);
    assert.equal(stat.isFile(), true);

    await assert.rejects(
      () => entryService.getAuthorizedLeadFile(created.files[0].id, unassignedAgentActor),
      ForbiddenException,
    );

    // Duplicate check & submission rejection on same email
    const dupCheck = await entryService.checkDuplicates(
      activeCampaignId,
      { email: '  ALICE.VANCE@m6a-unique-1.test ' },
      assignedAgentActor,
    );
    assert.equal(dupCheck.hasBlocker, true);

    await assert.rejects(
      () =>
        entryService.submitLead(
          activeCampaignId,
          {
            first_name: 'Alice2',
            last_name: 'Vance2',
            email: 'ALICE.VANCE@m6a-unique-1.test',
            company_name: 'Vance Industries',
            country: 'United States',
          },
          [],
          assignedAgentActor,
          '10.0.0.15',
        ),
      ConflictException,
    );
  });

  it('enforces 90-day client Delivered domain suppression and cleans up uploaded files on rejection', async () => {
    const uniqueDomain = `suppressed-${Date.now()}.test`;
    const first = await entryService.submitLead(
      activeCampaignId,
      {
        first_name: 'Bob',
        last_name: 'Builder',
        email: `bob@${uniqueDomain}`,
        company_name: 'Suppressed Co',
        company_website: `https://${uniqueDomain}`,
        country: 'United Kingdom',
      },
      [],
      assignedAgentActor,
      '10.0.0.16',
    );
    createdLeadIds.push(first.id);

    // Mark first lead as Delivered within 90 days
    const pool = getPool();
    await pool.query(
      `UPDATE leads SET client_delivery_status = 'Delivered', updated_at_utc = UTC_TIMESTAMP() WHERE id = ?`,
      [first.id],
    );

    // Attempt second lead from same domain with an uploaded recording; must reject AND remove orphan file
    const beforeFiles = await fs
      .readdir(path.join(storageService.getRootDir(), 'recordings'), { recursive: true })
      .catch(() => [] as string[]);

    const orphanRec: UploadedFileLike = {
      fieldname: 'recording',
      originalname: 'should-be-cleaned.mp3',
      mimetype: 'audio/mpeg',
      size: 32,
      buffer: Buffer.from('orphan-audio'),
    };

    await assert.rejects(
      () =>
        entryService.submitLead(
          activeCampaignId,
          {
            first_name: 'Carol',
            last_name: 'DifferentEmail',
            email: `carol@${uniqueDomain}`,
            company_name: 'Suppressed Co',
            company_website: `https://www.${uniqueDomain}`,
            country: 'India',
          },
          [orphanRec],
          assignedAgentActor,
          '10.0.0.16',
        ),
      ConflictException,
    );

    const afterFiles = await fs
      .readdir(path.join(storageService.getRootDir(), 'recordings'), { recursive: true })
      .catch(() => [] as string[]);
    assert.equal(
      afterFiles.length,
      beforeFiles.length,
      'Rejected submission must clean up uploaded recording files',
    );
  });
});
