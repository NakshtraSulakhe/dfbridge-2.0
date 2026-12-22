import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsPurgeService } from './leads-purge.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m6f2',
  email: 'admin_m6f2@local.test',
  fullName: 'Admin M6F2',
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
  id: 993001,
  username: 'sdr_m6f2',
  role: 'sdr',
  rawRole: 'sdr',
  permissions: ['leads.entry'],
};

const synSchema = `m6f2_syn_${crypto.randomBytes(4).toString('hex')}`;
const createdFiles: string[] = [];

describe('M6F-2 Global Lead Purge (Isolated Synthetic Schema)', () => {
  const dynamicTableService = new DynamicTableService();
  const leadStorageService = new LeadStorageService();
  const service = new LeadsPurgeService(dynamicTableService, leadStorageService);

  before(async () => {
    const pool = getPool();
    await pool.query(`CREATE DATABASE \`${synSchema}\``);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id VARCHAR(64) NOT NULL,
        recording_path VARCHAR(255) NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.lead_activity (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id INT NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.lead_files (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id INT NOT NULL,
        file_path VARCHAR(255) NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.form_submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id INT NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.leads_syn_001 (
        id INT PRIMARY KEY,
        lead_code VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.leads_syn_002 (
        id INT PRIMARY KEY,
        lead_code VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.qa_audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id INT NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.call_transcripts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        recording_id INT NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.call_qa_analysis (
        recording_id INT PRIMARY KEY
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.campaign_delivery_files (
        id INT AUTO_INCREMENT PRIMARY KEY,
        campaign_id INT NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.lead_upload_runs (
        id INT AUTO_INCREMENT PRIMARY KEY
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.lead_upload_rejections (
        id INT AUTO_INCREMENT PRIMARY KEY
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.lead_deletion_audit LIKE leads.lead_deletion_audit
    `).catch(async () => {
      await service.ensureAuditTable();
      await pool.query(`CREATE TABLE \`${synSchema}\`.lead_deletion_audit LIKE lead_deletion_audit`);
    });
    await pool.query(`CREATE TABLE \`${synSchema}\`.dbms_audit_logs LIKE dbms_audit_logs`);

    const safeRel = `recordings/m6f2_purge_${crypto.randomBytes(4).toString('hex')}.mp3`;
    const safeAbs = path.resolve(leadStorageService.getRootDir(), safeRel);
    await fs.mkdir(path.dirname(safeAbs), { recursive: true });
    await fs.writeFile(safeAbs, Buffer.from('syn-audio'));
    createdFiles.push(safeAbs);

    await pool.query(
      `INSERT INTO \`${synSchema}\`.leads (id, lead_id, recording_path) VALUES (1, 'SYN-1', ?), (2, 'SYN-2', 'uploads/legacy/keep.mp3')`,
      [safeRel],
    );
    await pool.query(`INSERT INTO \`${synSchema}\`.lead_activity (lead_id) VALUES (1), (2)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.lead_files (id, lead_id, file_path) VALUES (10, 1, ?)`, [safeRel]);
    await pool.query(`INSERT INTO \`${synSchema}\`.form_submissions (lead_id) VALUES (1), (2)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.leads_syn_001 (id, lead_code) VALUES (1, 'SYN-1')`);
    await pool.query(`INSERT INTO \`${synSchema}\`.leads_syn_002 (id, lead_code) VALUES (2, 'SYN-2')`);
    await pool.query(`INSERT INTO \`${synSchema}\`.qa_audit_logs (lead_id) VALUES (1)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.call_transcripts (recording_id) VALUES (10)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.call_qa_analysis (recording_id) VALUES (10)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.campaign_delivery_files (campaign_id) VALUES (87)`);
    await pool.query(`INSERT INTO \`${synSchema}\`.lead_upload_runs () VALUES ()`);
  });

  after(async () => {
    const pool = getPool();
    await pool.query(`DROP DATABASE IF EXISTS \`${synSchema}\``);
    for (const fp of createdFiles) {
      await fs.rm(fp, { force: true }).catch(() => undefined);
    }
    await closePool();
  });

  it('enforces leads.purge authorization, confirmation, reason, dry-run integrity, and drift detection', async () => {
    await assert.rejects(() => service.previewGlobalPurge(sdrActor, synSchema), ForbiddenException);
    await assert.rejects(
      () =>
        service.executeGlobalPurge(
          {
            confirmText: 'DELETE ALL',
            reason: 'unauth',
            previewSnapshotHash: '0123456789abcdef',
            finalConfirmed: true,
          },
          sdrActor,
          null,
          synSchema,
        ),
      ForbiddenException,
    );

    const preview = await service.previewGlobalPurge(adminActor, synSchema);
    assert.equal(preview.totalLeads, 2);
    assert.equal(preview.totalDynamicTables, 2);
    assert.equal(preview.retainedCounts.qa_audit_logs, 1);
    assert.equal(preview.retainedCounts.campaign_delivery_files, 1);
    assert.equal(preview.fileSummary.eligibleStorageFiles, 1);
    assert.equal(preview.fileSummary.protectedLegacyOrUnsafePaths, 1);

    await assert.rejects(
      () =>
        service.executeGlobalPurge(
          {
            confirmText: 'DELETE',
            reason: 'wrong phrase',
            previewSnapshotHash: preview.previewSnapshotHash,
            finalConfirmed: true,
          },
          adminActor,
          null,
          synSchema,
        ),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        service.executeGlobalPurge(
          {
            confirmText: 'DELETE ALL',
            reason: 'a',
            previewSnapshotHash: preview.previewSnapshotHash,
            finalConfirmed: true,
          },
          adminActor,
          null,
          synSchema,
        ),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        service.executeGlobalPurge(
          {
            confirmText: 'DELETE ALL',
            reason: 'stale hash drift test',
            previewSnapshotHash: 'stale_hash_value_0000',
            finalConfirmed: true,
          },
          adminActor,
          null,
          synSchema,
        ),
      ConflictException,
    );
  });

  it('rolls back cleanly on injected failure and then executes full isolated purge with retained QA & durable audit', async () => {
    const pool = getPool();
    const preview = await service.previewGlobalPurge(adminActor, synSchema);

    await assert.rejects(() =>
      service.executeGlobalPurge(
        {
          confirmText: 'DELETE ALL',
          reason: 'M6F2 rollback test',
          previewSnapshotHash: preview.previewSnapshotHash,
          finalConfirmed: true,
          injectFailureStage: 'before_leads_delete',
        },
        adminActor,
        '127.0.0.1',
        synSchema,
      ),
    );

    const [afterRollback] = await pool.query<Array<{ cnt: number } & any>>(
      `SELECT COUNT(*) AS cnt FROM \`${synSchema}\`.leads`,
    );
    assert.equal(Number(afterRollback[0].cnt), 2);

    const res = await service.executeGlobalPurge(
      {
        confirmText: 'DELETE ALL',
        reason: 'M6F2 isolated synthetic purge',
        previewSnapshotHash: preview.previewSnapshotHash,
        finalConfirmed: true,
        deleteFiles: true,
      },
      adminActor,
      '127.0.0.1',
      synSchema,
    );

    assert.equal(res.status, 'completed');
    assert.equal(res.preCounts.leads, 2);
    assert.equal(res.postCounts.leads, 0);
    assert.equal(res.postCounts.dynamic_tables, 0);
    assert.equal(res.retainedCounts.qa_audit_logs, 1);
    assert.equal(res.retainedCounts.call_transcripts, 1);
    assert.equal(res.retainedCounts.call_qa_analysis, 1);
    assert.equal(res.retainedCounts.campaign_delivery_files, 1);
    assert.equal(res.retainedCounts.lead_upload_runs, 1);
    assert.equal(res.fileCleanup.deleted.length, 1);
    assert.equal(res.fileCleanup.skipped.length, 1);

    const [auditRows] = await pool.query<Array<{ status: string } & any>>(
      `SELECT status FROM \`${synSchema}\`.lead_deletion_audit WHERE operation_id = ?`,
      [res.operationId],
    );
    assert.equal(auditRows.length, 1);
    assert.equal(auditRows[0].status, 'completed');
  });
});
