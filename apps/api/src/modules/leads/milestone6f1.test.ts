import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService, assertSafeIdentifier } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsPurgeService } from './leads-purge.service';

const baseActor: AuthUser = {
  id: 1,
  username: 'admin_m6f1',
  email: 'admin_m6f1@local.test',
  fullName: 'Admin M6F1',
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

const directorActor: AuthUser = {
  ...baseActor,
  id: 992001,
  username: 'director_m6f1',
  role: 'director',
  rawRole: 'director',
};

const opsManagerActor: AuthUser = {
  ...baseActor,
  id: 992002,
  username: 'opsmgr_m6f1',
  role: 'operations_manager',
  rawRole: 'operations_manager',
};

const sdrActor: AuthUser = {
  ...baseActor,
  id: 992003,
  username: 'sdr_m6f1',
  role: 'sdr',
  rawRole: 'sdr',
};

const clientIdorActor: AuthUser = {
  ...baseActor,
  id: 992004,
  username: 'client_idor_m6f1',
  role: 'director',
  rawRole: 'director',
  clientId: 1,
};

const managerDirectorActor: AuthUser = {
  ...baseActor,
  id: 992005,
  username: 'mgrdir_m6f1',
  role: 'manager_director',
  rawRole: 'manager_director',
};

const opsDirectorActor: AuthUser = {
  ...baseActor,
  id: 992006,
  username: 'opsdir_m6f1',
  role: 'operations_director',
  rawRole: 'operations_director',
};

const vendorIdorActor: AuthUser = {
  ...baseActor,
  id: 992007,
  username: 'vendor_idor_m6f1',
  role: 'director',
  rawRole: 'director',
  vendorId: 1,
};

const createdLeadIds: number[] = [];
const createdOps: string[] = [];
const createdQaIds: number[] = [];
const createdFiles: string[] = [];
const dynamicCleanups: Array<{ tableName: string; leadId: number }> = [];

async function createSyntheticLead(params: {
  campaignId: number;
  dynTable: string | null;
  recordingPath?: string;
  filePaths?: string[];
  withQaAudit?: boolean;
}) {
  const pool = getPool();
  const ref = `M6F1_${crypto.randomBytes(4).toString('hex')}`;
  const [res] = await pool.execute<any>(
    `INSERT INTO leads
     (lead_id, campaign_id, first_name, last_name, email, company_name, qa_status, client_delivery_status, recording_path)
     VALUES (?, ?, 'Synthetic', 'DeleteTest', ?, 'M6F1 Corp', 'Pending', 'Pending', ?)`,
    [ref, params.campaignId, `${ref.toLowerCase()}@example.com`, params.recordingPath ?? ''],
  );
  const leadId = Number(res.insertId);
  createdLeadIds.push(leadId);

  await pool.execute(
    `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json) VALUES (?, 1, 'created', '{}')`,
    [leadId],
  );
  await pool.execute(
    `INSERT INTO form_submissions (campaign_id, form_id, lead_id, data_json, submitted_at) VALUES (?, 1, ?, '{}', NOW())`,
    [params.campaignId, leadId],
  );

  for (const fp of params.filePaths || []) {
    await pool.execute(
      `INSERT INTO lead_files (lead_id, field_id, file_path) VALUES (?, 'call_recording', ?)`,
      [leadId, fp],
    );
  }

  if (params.dynTable) {
    dynamicCleanups.push({ tableName: params.dynTable, leadId });
    await pool.execute(
      `INSERT INTO \`${params.dynTable}\`
       (id, campaign_id, lead_code, first_name, last_name, email, company_name, qa_status, client_delivery_status)
       VALUES (?, ?, ?, 'Synthetic', 'DeleteTest', ?, 'M6F1 Corp', 'Pending', 'Pending')`,
      [leadId, params.campaignId, ref, `${ref.toLowerCase()}@example.com`],
    );
  }

  if (params.withQaAudit) {
    const [qaRes] = await pool.execute<any>(
      `INSERT INTO qa_audit_logs (lead_id, prev_status, campaign_id, qa_status, qa_comment, client_delivery_status, qa_reviewed_by)
       VALUES (?, 'Pending', ?, 'Qualified', 'M6F1 QA retention check', 'Pending', 1)`,
      [leadId, params.campaignId],
    );
    createdQaIds.push(Number(qaRes.insertId));
  }

  return { leadId, ref };
}

describe('M6F-1 Single-Lead Hard Delete', () => {
  const dynamicTableService = new DynamicTableService();
  const leadStorageService = new LeadStorageService();
  const service = new LeadsPurgeService(dynamicTableService, leadStorageService);

  after(async () => {
    const pool = getPool();
    for (const d of dynamicCleanups) {
      await pool.query(`DELETE FROM \`${d.tableName}\` WHERE id = ?`, [d.leadId]).catch(() => undefined);
    }
    if (createdQaIds.length > 0) {
      await pool.query(
        `DELETE FROM qa_audit_logs WHERE id IN (${createdQaIds.map(() => '?').join(',')})`,
        createdQaIds,
      );
    }
    if (createdLeadIds.length > 0) {
      const ph = createdLeadIds.map(() => '?').join(',');
      await pool.query(`DELETE FROM lead_activity WHERE lead_id IN (${ph})`, createdLeadIds);
      await pool.query(`DELETE FROM lead_files WHERE lead_id IN (${ph})`, createdLeadIds);
      await pool.query(`DELETE FROM form_submissions WHERE lead_id IN (${ph})`, createdLeadIds);
      await pool.query(`DELETE FROM leads WHERE id IN (${ph})`, createdLeadIds);
    }
    if (createdOps.length > 0) {
      await pool.query(
        `DELETE FROM lead_deletion_audit WHERE operation_id IN (${createdOps.map(() => '?').join(',')})`,
        createdOps,
      );
    }
    await pool.query(
      `DELETE FROM dbms_audit_logs WHERE module_source = 'm6f_lead_purge' AND created_at >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
    );
    for (const fp of createdFiles) {
      await fs.rm(fp, { force: true }).catch(() => undefined);
    }
    await closePool();
  });

  it('enforces RBAC, IDOR guard, confirmation text, mandatory reason, and valid lead ID', async () => {
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'test' },
          opsManagerActor,
        ),
      ForbiddenException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'test' },
          sdrActor,
        ),
      ForbiddenException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'test' },
          clientIdorActor,
        ),
      ForbiddenException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          0,
          { confirmText: 'DELETE', reason: 'valid reason' },
          baseActor,
        ),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'WRONG', reason: 'valid reason' },
          baseActor,
        ),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'ab' },
          baseActor,
        ),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'valid reason' },
          baseActor,
        ),
      NotFoundException,
    );
  });

  it('deletes synthetic lead as admin, preserves QA audit & physical file when deleteFiles=false, and writes durable tombstone', async () => {
    const pool = getPool();
    const [campRows] = await pool.query<Array<{ campaign_id: number; code: string } & any>>(
      `SELECT cd.campaign_id, cd.code
       FROM campaign_details cd
       INNER JOIN information_schema.tables t
         ON t.table_schema = DATABASE()
         AND LOWER(t.table_name) = LOWER(CONCAT('leads_', REPLACE(cd.code, '-', '_')))
       ORDER BY cd.campaign_id ASC
       LIMIT 1`,
    );
    const campId = Number(campRows[0].campaign_id);
    const dynTable = await dynamicTableService.resolveTableName(campId);
    assert.ok(dynTable);

    const relFile = `recordings/m6f1_keep_${crypto.randomBytes(4).toString('hex')}.mp3`;
    const absFile = path.resolve(leadStorageService.getRootDir(), relFile);
    await fs.mkdir(path.dirname(absFile), { recursive: true });
    await fs.writeFile(absFile, Buffer.from('audio-keep'));
    createdFiles.push(absFile);

    const { leadId } = await createSyntheticLead({
      campaignId: campId,
      dynTable,
      filePaths: [relFile],
      withQaAudit: true,
    });

    const result = await service.deleteSingleLead(
      leadId,
      { confirmText: 'DELETE', reason: 'M6F1 admin delete test', deleteFiles: false },
      baseActor,
      '127.0.0.1',
    );
    createdOps.push(result.operationId);

    assert.equal(result.status, 'completed');
    assert.equal(result.deletedCounts.leads, 1);
    assert.equal(result.deletedCounts.dynamic_table_rows, 1);
    assert.equal(result.deletedCounts.lead_activity, 1);
    assert.equal(result.deletedCounts.lead_files, 1);
    assert.equal(result.deletedCounts.form_submissions, 1);
    assert.equal(result.retainedCounts.qa_audit_logs, 1);
    assert.equal(result.fileCleanup.deleted.length, 0);

    // Physical file remains on disk because deleteFiles=false
    const stat = await fs.stat(absFile);
    assert.ok(stat.isFile());

    // Durable tombstone survives lead_activity deletion
    const [auditRows] = await pool.query<Array<{ status: string; reason: string } & any>>(
      'SELECT status, reason FROM lead_deletion_audit WHERE operation_id = ?',
      [result.operationId],
    );
    assert.equal(auditRows.length, 1);
    assert.equal(auditRows[0].status, 'completed');
  });

  it('supports director delete, cleans safe storage files, blocks traversal/legacy paths, handles missing dyn row, and rolls back on failure', async () => {
    const pool = getPool();
    const [campRows] = await pool.query<Array<{ campaign_id: number } & any>>(
      'SELECT campaign_id FROM campaign_details LIMIT 1',
    );
    const campId = Number(campRows[0].campaign_id);

    const safeRel = `recordings/m6f1_del_${crypto.randomBytes(4).toString('hex')}.mp3`;
    const safeAbs = path.resolve(leadStorageService.getRootDir(), safeRel);
    await fs.mkdir(path.dirname(safeAbs), { recursive: true });
    await fs.writeFile(safeAbs, Buffer.from('audio-delete'));
    createdFiles.push(safeAbs);

    // Missing dynamic table row + safe file + traversal + legacy path
    const { leadId: lead1 } = await createSyntheticLead({
      campaignId: campId,
      dynTable: null,
      recordingPath: '../../etc/passwd',
      filePaths: [safeRel, 'uploads/recordings/legacy_php_file.mp3'],
    });

    const res1 = await service.deleteSingleLead(
      lead1,
      { confirmText: 'DELETE', reason: 'M6F1 director cleanup test', deleteFiles: true },
      directorActor,
      '127.0.0.1',
    );
    createdOps.push(res1.operationId);
    assert.equal(res1.deletedCounts.leads, 1);
    assert.deepEqual(res1.fileCleanup.deleted, [safeRel]);
    assert.equal(res1.fileCleanup.skipped.length, 2);
    await assert.rejects(() => fs.stat(safeAbs));

    // Rollback on injected failure
    const { leadId: lead2 } = await createSyntheticLead({
      campaignId: campId,
      dynTable: null,
    });

    await assert.rejects(() =>
      service.deleteSingleLead(
        lead2,
        {
          confirmText: 'DELETE',
          reason: 'M6F1 rollback test',
          injectFailureStage: 'before_lead_delete',
        },
        baseActor,
      ),
    );

    const [stillExists] = await pool.query<Array<{ id: number } & any>>(
      'SELECT id FROM leads WHERE id = ?',
      [lead2],
    );
    assert.equal(stillExists.length, 1);

    const [failedAudit] = await pool.query<Array<{ operation_id: string; status: string } & any>>(
      "SELECT operation_id, status FROM lead_deletion_audit WHERE lead_id = ? AND status = 'failed' ORDER BY id DESC LIMIT 1",
      [lead2],
    );
    assert.equal(failedAudit.length, 1);
    createdOps.push(failedAudit[0].operation_id);
  });

  it('allows manager_director and operations_director, blocks vendor IDOR, rejects duplicate delete & unsafe table identifiers', async () => {
    const pool = getPool();
    const [campRows] = await pool.query<Array<{ campaign_id: number } & any>>(
      'SELECT campaign_id FROM campaign_details ORDER BY campaign_id ASC LIMIT 1',
    );
    const campId = Number(campRows[0].campaign_id);

    // Vendor IDOR blocked
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          99999999,
          { confirmText: 'DELETE', reason: 'vendor idor check' },
          vendorIdorActor,
        ),
      ForbiddenException,
    );

    // Unsafe SQL dynamic table identifier rejected
    assert.throws(
      () => assertSafeIdentifier('leads; DROP TABLE leads', 'table'),
      BadRequestException,
    );

    // manager_director deletion
    const { leadId: mdLead } = await createSyntheticLead({
      campaignId: campId,
      dynTable: null,
    });
    const mdRes = await service.deleteSingleLead(
      mdLead,
      { confirmText: 'DELETE', reason: 'M6F1 manager_director test', deleteFiles: false },
      managerDirectorActor,
      '127.0.0.1',
    );
    createdOps.push(mdRes.operationId);
    assert.equal(mdRes.status, 'completed');
    assert.equal(mdRes.deletedCounts.leads, 1);

    // Duplicate delete request rejected cleanly
    await assert.rejects(
      () =>
        service.deleteSingleLead(
          mdLead,
          { confirmText: 'DELETE', reason: 'duplicate delete attempt' },
          managerDirectorActor,
        ),
      NotFoundException,
    );

    // operations_director deletion
    const { leadId: odLead } = await createSyntheticLead({
      campaignId: campId,
      dynTable: null,
    });
    const odRes = await service.deleteSingleLead(
      odLead,
      { confirmText: 'DELETE', reason: 'M6F1 operations_director test', deleteFiles: false },
      opsDirectorActor,
      '127.0.0.1',
    );
    createdOps.push(odRes.operationId);
    assert.equal(odRes.status, 'completed');
    assert.equal(odRes.deletedCounts.leads, 1);
  });
});
