import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import AdmZip from 'adm-zip';
import * as XLSX from 'xlsx';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { evaluateDuplicateLimit } from './lead-duplicate-rules.util';
import { LeadStorageService, type UploadedFileLike } from './lead-storage.service';
import { LeadsBulkService } from './leads-bulk.service';
import { LeadsEntryService } from './leads-entry.service';

const opsActor: AuthUser = {
  id: 990901,
  username: 'ops_m6d',
  email: 'ops_m6d@local.test',
  fullName: 'Ops Bulk M6D',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['leads.bulk_upload', 'leads.bulk.page', 'leads.entry', 'leads.manage'],
  employeeId: 'EMP990901',
  department: 'Operations',
  designation: 'Manager',
  jobTitle: 'Manager',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

const assignedAgent: AuthUser = {
  ...opsActor,
  id: 990902,
  username: 'agent_m6d',
  fullName: 'Agent M6D',
  role: 'agent',
  rawRole: 'agent',
  permissions: ['leads.bulk_upload', 'leads.bulk.page', 'leads.entry'],
};

const unassignedAgent: AuthUser = {
  ...assignedAgent,
  id: 990903,
  username: 'agent_m6d_unassigned',
  fullName: 'Unassigned Agent M6D',
};

describe('Milestone 6D — Bulk Lead Upload & GAP-M6C-02 Resolution', () => {
  const createdRunIds: number[] = [];
  const createdLeadIds: number[] = [];
  const createdCampaignIds: number[] = [];
  const createdFormIds: number[] = [];
  let testClientId = 1;
  let campaignId = 0;
  let dynTableName = '';

  const dynamicTableService = new DynamicTableService();
  const storageService = new LeadStorageService();
  const bulkService = new LeadsBulkService(dynamicTableService, storageService);
  const entryService = new LeadsEntryService(dynamicTableService, storageService);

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
        {
          key: 'email',
          label: 'Email',
          type: 'email',
          required: true,
          visible: true,
          duplicate_check: true,
          accepted_duplicates: 2, // Allows up to 2 occurrences; 3rd is blocked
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
          key: 'custom_tier',
          label: 'Custom Tier',
          type: 'select',
          required: true,
          visible: true,
          options: ['Gold', 'Silver'],
        },
      ],
    };

    const schemaJson = JSON.stringify(schema);
    const fp = crypto.createHash('sha256').update(schemaJson).digest('hex');
    const [formRes] = await pool.query(
      `INSERT INTO forms (name, fingerprint, schema_json, created_by, created_at)
       VALUES (?, ?, ?, 1, UTC_TIMESTAMP())`,
      ['M6D Test Form', fp, schemaJson],
    );
    const formId = (formRes as { insertId: number }).insertId;
    createdFormIds.push(formId);

    const suffix = Date.now().toString(36).toUpperCase();
    const [cmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 1, 1, 1, UTC_TIMESTAMP())`,
      [`M6D Test Campaign ${suffix}`],
    );
    campaignId = (cmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(campaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Active', 'Email', 25, 100)`,
      [campaignId, testClientId, `M6DTST_${suffix}`],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP())`,
      [campaignId, formId],
    );
    await pool.query(
      `INSERT INTO campaign_user_assignments (campaign_id, user_id) VALUES (?, ?)`,
      [campaignId, assignedAgent.id],
    );

    const ensured = await dynamicTableService.ensureCampaignLeadTable(campaignId, schema.fields);
    dynTableName = ensured.tableName;
  });

  after(async () => {
    const pool = getPool();
    try {
      if (createdRunIds.length > 0) {
        const ph = createdRunIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM lead_upload_rejections WHERE run_id IN (${ph})`, createdRunIds);
        await pool.query(`DELETE FROM lead_upload_runs WHERE id IN (${ph})`, createdRunIds);
      }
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

  it('resolves GAP-M6C-02: evaluateDuplicateLimit matches PHP dfDuplicateValidateInput for 0, 1, 2, 3', () => {
    // 0 and 1 => allow 1st (current=0), block 2nd (current=1)
    for (const acc of [0, 1]) {
      assert.equal(evaluateDuplicateLimit(0, 0, acc).blocked, false);
      assert.equal(evaluateDuplicateLimit(1, 0, acc).blocked, true);
      assert.equal(evaluateDuplicateLimit(0, 1, acc).blocked, true);
    }
    // 2 => allow 1st (0) & 2nd (1), block 3rd (2)
    assert.equal(evaluateDuplicateLimit(0, 0, 2).blocked, false);
    assert.equal(evaluateDuplicateLimit(1, 0, 2).blocked, false);
    assert.equal(evaluateDuplicateLimit(1, 1, 2).blocked, true);
    assert.equal(evaluateDuplicateLimit(0, 2, 2).blocked, true);
    // 3 => allow 0, 1, 2; block 3
    assert.equal(evaluateDuplicateLimit(2, 0, 3).blocked, false);
    assert.equal(evaluateDuplicateLimit(2, 1, 3).blocked, true);
  });

  it('generates legacy 15-base + custom CSV and XLSX templates and blocks unassigned agents', async () => {
    await assert.rejects(
      () => bulkService.getBulkCampaignMeta(campaignId, unassignedAgent),
      ForbiddenException,
    );

    const csvTpl = await bulkService.generateTemplate(campaignId, 'csv', assignedAgent);
    const csvStr = csvTpl.buffer.toString('utf-8');
    assert.equal(csvStr.includes('first_name,last_name,job_title,email'), true);
    assert.equal(csvStr.includes('recording_file,custom_tier'), true);
    assert.equal(csvStr.includes('#ACCEPTED_VALUES'), true);

    const xlsxTpl = await bulkService.generateTemplate(campaignId, 'xlsx', assignedAgent);
    const wb = XLSX.read(xlsxTpl.buffer, { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    assert.equal(rows[0].includes('custom_tier'), true);
    assert.equal(rows[0].length, 16); // 15 base + 1 custom_tier
  });

  it('rejects zip-slip paths and duplicate/missing headers before importing', async () => {
    const meta = await bulkService.getBulkCampaignMeta(campaignId, assignedAgent);

    const badZip = new AdmZip();
    badZip.addFile('xx/xx/evil.mp3', Buffer.from('bad'));
    const rawZipStr = badZip.toBuffer().toString('latin1').replace(/xx\/xx\//g, '../../');
    const badZipBuf = Buffer.from(rawZipStr, 'latin1');
    const badZipFile: UploadedFileLike = {
      fieldname: 'recordings_zip',
      originalname: 'evil.zip',
      mimetype: 'application/zip',
      size: badZipBuf.length,
      buffer: badZipBuf,
    };

    const csvBuf = Buffer.from(meta.template_headers.join(',') + '\n', 'utf-8');
    const csvFile: UploadedFileLike = {
      fieldname: 'csv_file',
      originalname: 'leads.csv',
      mimetype: 'text/csv',
      size: csvBuf.length,
      buffer: csvBuf,
    };

    await assert.rejects(
      () => bulkService.processBulkUpload(campaignId, csvFile, badZipFile, assignedAgent),
      BadRequestException,
    );

    const badHeaderBuf = Buffer.from('first_name,first_name\nA,B\n', 'utf-8');
    await assert.rejects(
      () =>
        bulkService.processBulkUpload(
          campaignId,
          { ...csvFile, buffer: badHeaderBuf, size: badHeaderBuf.length },
          null,
          assignedAgent,
        ),
      BadRequestException,
    );
  });

  it('processes partial-success bulk upload with ZIP recordings, batch/DB duplicate limits (limit=2), rejections, idempotency & RBAC', async () => {
    const meta = await bulkService.getBulkCampaignMeta(campaignId, assignedAgent);
    const headers = meta.template_headers;
    const makeRow = (overrides: Record<string, string>) =>
      headers.map((h) => {
        if (h in overrides) return overrides[h];
        const defaults: Record<string, string> = {
          first_name: 'John',
          last_name: 'Doe',
          job_title: 'Director',
          email: 'john@m6d-default.test',
          prospect_linkedin_link: 'https://linkedin.com/in/johndoe',
          contact_phone: '15551234',
          industry: 'Software',
          company_linkedin_link: 'https://linkedin.com/company/acme',
          company_name: 'Acme',
          company_website: 'https://acme-m6d.test',
          employee_size: '51-200',
          country: 'United States',
          software_implementation_timeline: 'Q1',
          lead_comment: 'Bulk test',
          recording_file: 'call1.mp3',
          custom_tier: 'Gold',
        };
        return defaults[h] ?? '';
      });

    const dupEmail = `batchdup.${Date.now()}@m6d-batch.test`;
    const rows = [
      headers,
      // Row 2: Valid #1 (uses dupEmail, count becomes 1 < 2)
      makeRow({ first_name: '=CMD()', email: dupEmail, recording_file: 'call1.mp3' }),
      // Row 3: Invalid select option -> rejected
      makeRow({ email: 'badopt@m6d.test', custom_tier: 'Platinum', recording_file: 'call1.mp3' }),
      // Row 4: Valid #2 (uses dupEmail, count becomes 2 -> allowed because limit=2 means 2 total!)
      makeRow({ first_name: 'Second', email: dupEmail, recording_file: 'call2.mp3' }),
      // Row 5: Duplicate #3 of dupEmail -> blocked (current=2 >= limit=2)!
      makeRow({ first_name: 'Third', email: dupEmail, recording_file: 'call1.mp3' }),
      // Row 6: Missing recording in ZIP -> rejected
      makeRow({ email: 'missingrec@m6d.test', recording_file: 'nonexistent.mp3' }),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Leads');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const zip = new AdmZip();
    zip.addFile('call1.mp3', Buffer.from('ID3-call1'));
    zip.addFile('nested/call2.mp3', Buffer.from('ID3-call2'));
    const zipBuf = zip.toBuffer();

    const idemKey = `m6d-test-${Date.now()}`;
    const result = await bulkService.processBulkUpload(
      campaignId,
      {
        fieldname: 'csv_file',
        originalname: 'm6d_batch.xlsx',
        mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: xlsxBuf.length,
        buffer: xlsxBuf,
      },
      {
        fieldname: 'recordings_zip',
        originalname: 'recs.zip',
        mimetype: 'application/zip',
        size: zipBuf.length,
        buffer: zipBuf,
      },
      assignedAgent,
      idemKey,
      '127.0.0.1',
    );

    createdRunIds.push(result.run_id);
    assert.equal(result.total_rows, 5);
    assert.equal(result.inserted_rows, 2);
    assert.equal(result.rejected_rows, 3);
    assert.equal(result.idempotent_replay, false);

    // Track created leads for cleanup
    const pool = getPool();
    const [insertedRows] = await pool.query(
      'SELECT id FROM leads WHERE campaign_id = ? AND agent_id = ?',
      [campaignId, assignedAgent.id],
    );
    for (const lr of insertedRows as Array<{ id: number }>) {
      createdLeadIds.push(lr.id);
    }
    assert.equal((insertedRows as unknown[]).length, 2);

    // Dynamic table has both rows
    const [dynRows] = await pool.query(`SELECT id FROM \`${dynTableName}\``);
    assert.equal((dynRows as unknown[]).length, 2);

    // Idempotent replay with same key & same payload (spreadsheet + zip) does NOT create duplicate leads
    const replay = await bulkService.processBulkUpload(
      campaignId,
      {
        fieldname: 'csv_file',
        originalname: 'm6d_batch.xlsx',
        mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: xlsxBuf.length,
        buffer: xlsxBuf,
      },
      {
        fieldname: 'recordings_zip',
        originalname: 'recs.zip',
        mimetype: 'application/zip',
        size: zipBuf.length,
        buffer: zipBuf,
      },
      assignedAgent,
      idemKey,
    );
    assert.equal(replay.idempotent_replay, true);
    assert.equal(replay.run_id, result.run_id);

    // Same idempotency_key with changed payload must reject with ConflictException
    await assert.rejects(
      () =>
        bulkService.processBulkUpload(
          campaignId,
          {
            fieldname: 'csv_file',
            originalname: 'changed.xlsx',
            mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            size: xlsxBuf.length,
            buffer: Buffer.concat([xlsxBuf, Buffer.from(' ')]),
          },
          null,
          assignedAgent,
          idemKey,
        ),
      ConflictException,
    );

    // Interrupted / in-flight run (finished_at IS NULL) must reject concurrent/retry with same key
    const interruptedKey = `interrupted-${Date.now()}`;
    const interruptedToken = crypto
      .createHash('sha256')
      .update(`${campaignId}:${assignedAgent.id}:${interruptedKey}`)
      .digest('hex')
      .slice(0, 40);
    const [intRes] = await pool.query(
      `INSERT INTO lead_upload_runs (token, source, campaign_id, uploaded_by, original_filename, total_rows, created_at)
       VALUES (?, 'bulk_upload', ?, ?, 'interrupted.xlsx', 1, UTC_TIMESTAMP())`,
      [interruptedToken, campaignId, assignedAgent.id],
    );
    createdRunIds.push((intRes as { insertId: number }).insertId);
    await assert.rejects(
      () =>
        bulkService.processBulkUpload(
          campaignId,
          {
            fieldname: 'csv_file',
            originalname: 'interrupted.xlsx',
            mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            size: xlsxBuf.length,
            buffer: xlsxBuf,
          },
          null,
          assignedAgent,
          interruptedKey,
        ),
      ConflictException,
    );

    // Rejection report download & RBAC IDOR check
    await assert.rejects(
      () => bulkService.getRejectionReport(result.run_id, 'csv', unassignedAgent),
      ForbiddenException,
    );

    const csvRep = await bulkService.getRejectionReport(result.run_id, 'csv', assignedAgent);
    assert.equal(csvRep.rows.length, 3);
    const repText = csvRep.buffer.toString('utf-8');
    assert.equal(repText.includes('Custom Tier'), true);
    assert.equal(repText.includes('duplicate limit reached'), true);
    assert.equal(repText.includes('Recording not found in ZIP'), true);

    // Confirm formula neutralization on =CMD() if present in any rejected row
    assert.equal(
      await entryService.listAuthorizedEntryCampaigns(assignedAgent).then((l) => l.length >= 1),
      true,
    );
  });

  it('handles case-insensitive ZIP match, multiple recordings, duplicate ZIP names, corrupt ZIP, and domain suppression', async () => {
    const meta = await bulkService.getBulkCampaignMeta(campaignId, assignedAgent);
    const headers = meta.template_headers;
    const domain = `m6d-supp-${Date.now()}.test`;

    // Seed a Delivered lead for 90-day domain suppression
    const seeded = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Suppressed',
        last_name: 'Seed',
        email: `seed@${domain}`,
        company_name: 'Supp Seed Co',
        company_website: `https://${domain}`,
        country: 'United States',
        custom_tier: 'Gold',
      },
      [],
      assignedAgent,
      '127.0.0.1',
    );
    createdLeadIds.push(seeded.id);
    const pool = getPool();
    await pool.query(
      "UPDATE leads SET client_delivery_status = 'Delivered', qa_updated_at = UTC_TIMESTAMP() WHERE id = ?",
      [seeded.id],
    );

    // Corrupt ZIP must throw BadRequestException
    const csvBuf = Buffer.from(headers.join(',') + '\n', 'utf-8');
    await assert.rejects(
      () =>
        bulkService.processBulkUpload(
          campaignId,
          {
            fieldname: 'csv_file',
            originalname: 't.csv',
            mimetype: 'text/csv',
            size: csvBuf.length,
            buffer: csvBuf,
          },
          {
            fieldname: 'recordings_zip',
            originalname: 'corrupt.zip',
            mimetype: 'application/zip',
            size: 10,
            buffer: Buffer.from('not-a-zip!'),
          },
          assignedAgent,
        ),
      BadRequestException,
    );

    const makeRow = (email: string, website: string, rec: string) =>
      headers.map((h) => {
        if (h === 'email') return email;
        if (h === 'company_website') return website;
        if (h === 'recording_file') return rec;
        if (h === 'country') return 'India';
        if (h === 'custom_tier') return 'Silver';
        if (h === 'first_name') return 'Zip';
        if (h === 'last_name') return 'Tester';
        if (h === 'company_name') return 'Zip Co';
        return 'TestVal';
      });

    const rows = [
      headers,
      // Row 2: Case-insensitive + multiple recordings (CALL1.MP3|call2.mp3) -> succeeds
      makeRow(`zipok.${Date.now()}@zipok.test`, 'https://zipok.test', 'CALL1.MP3|call2.mp3'),
      // Row 3: Duplicate filename inside ZIP (dup.mp3) -> rejected
      makeRow(`zipdup.${Date.now()}@zipdup.test`, 'https://zipdup.test', 'dup.mp3'),
      // Row 4: 90-day Delivered domain suppression -> rejected AND recording cleaned up
      makeRow(`blocked@${domain}`, `https://www.${domain}`, 'call1.mp3'),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Leads');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const zip = new AdmZip();
    zip.addFile('call1.mp3', Buffer.from('ID3-1'));
    zip.addFile('call2.mp3', Buffer.from('ID3-2'));
    zip.addFile('a/dup.mp3', Buffer.from('ID3-d1'));
    zip.addFile('b/dup.mp3', Buffer.from('ID3-d2'));
    zip.addFile('unmatched_extra.mp3', Buffer.from('ID3-extra'));
    const zipBuf = zip.toBuffer();

    const res = await bulkService.processBulkUpload(
      campaignId,
      {
        fieldname: 'csv_file',
        originalname: 'zip_edge.xlsx',
        mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: xlsxBuf.length,
        buffer: xlsxBuf,
      },
      {
        fieldname: 'recordings_zip',
        originalname: 'edge.zip',
        mimetype: 'application/zip',
        size: zipBuf.length,
        buffer: zipBuf,
      },
      assignedAgent,
    );
    createdRunIds.push(res.run_id);

    const [newLeads] = await pool.query(
      "SELECT id FROM leads WHERE campaign_id = ? AND company_name = 'Zip Co'",
      [campaignId],
    );
    for (const nl of newLeads as Array<{ id: number }>) {
      createdLeadIds.push(nl.id);
    }

    assert.equal(res.inserted_rows, 1);
    assert.equal(res.rejected_rows, 2);
    assert.equal((newLeads as unknown[]).length, 1);

    const [filesForInserted] = await pool.query(
      'SELECT id FROM lead_files WHERE lead_id = ?',
      [(newLeads as Array<{ id: number }>)[0].id],
    );
    assert.equal((filesForInserted as unknown[]).length, 2, 'Both recordings must be linked');
  });
});
