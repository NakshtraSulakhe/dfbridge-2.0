import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { after, describe, it } from 'node:test';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { CampaignDeliveryService } from './campaign-delivery.service';

const adminUser: AuthUser = {
  id: 1,
  username: 'admin_m6e2',
  email: 'admin_m6e2@local.test',
  fullName: 'Admin M6E2',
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

const opsMgrUser: AuthUser = {
  ...adminUser,
  id: 991002,
  username: 'ops_mgr_m6e2',
  fullName: 'Ops Manager M6E2',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  permissions: ['campaigns.view'],
};

const clientUserOther: AuthUser = {
  ...adminUser,
  id: 991003,
  username: 'client_other_m6e2',
  fullName: 'Other Client M6E2',
  role: 'client_admin',
  rawRole: 'client_admin',
  clientId: 999999,
  permissions: ['campaigns.view'],
};

const createdFileIds: number[] = [];
const createdAuditIds: number[] = [];
const createdPaths: string[] = [];

describe('M6E-2 Campaign Delivery Files & Tracking', () => {
  const service = new CampaignDeliveryService();

  after(async () => {
    const pool = getPool();
    for (const fileId of createdFileIds) {
      await pool.query('DELETE FROM campaign_delivery_files WHERE id = ?', [fileId]);
    }
    if (createdAuditIds.length > 0) {
      await pool.query(
        `DELETE FROM dbms_audit_logs WHERE id IN (${createdAuditIds.map(() => '?').join(',')})`,
        createdAuditIds,
      );
    }
    for (const p of createdPaths) {
      await fs.rm(p, { force: true }).catch(() => undefined);
    }
    await closePool();
  });

  it('lists existing campaign_delivery_files and preserves baseline count', async () => {
    const pool = getPool();
    const [countRows] = await pool.query<Array<{ cnt: number } & any>>(
      'SELECT COUNT(*) AS cnt FROM campaign_delivery_files',
    );
    assert.equal(Number(countRows[0]?.cnt ?? 0), 49);

    const [sampleRows] = await pool.query<Array<{ campaign_id: number } & any>>(
      'SELECT campaign_id FROM campaign_delivery_files ORDER BY id DESC LIMIT 1',
    );
    assert.equal(sampleRows.length, 1);
    const campaignId = Number(sampleRows[0].campaign_id);

    const res = await service.listDeliveryFiles(campaignId, adminUser);
    assert.equal(res.can_upload, true);
    assert.ok(Array.isArray(res.items));
    assert.ok(res.items.length >= 1);
    assert.equal(typeof res.delivery_summary.pending, 'number');
    assert.equal(typeof res.delivery_summary.delivered, 'number');
    assert.equal(typeof res.delivery_summary.accepted, 'number');
    assert.equal(typeof res.delivery_summary.rejected, 'number');
  });

  it('enforces upload RBAC and cross-client isolation', async () => {
    const pool = getPool();
    const [campRows] = await pool.query<Array<{ id: number } & any>>(
      'SELECT id FROM campaigns ORDER BY id ASC LIMIT 1',
    );
    const campaignId = Number(campRows[0].id);

    await assert.rejects(
      () =>
        service.uploadDeliveryFile(
          campaignId,
          {
            fieldname: 'file',
            originalname: 'blocked.csv',
            mimetype: 'text/csv',
            size: 10,
            buffer: Buffer.from('a,b\n1,2\n'),
          },
          'CSV',
          null,
          opsMgrUser,
        ),
      ForbiddenException,
    );

    await assert.rejects(
      () => service.listDeliveryFiles(campaignId, clientUserOther),
      ForbiddenException,
    );
  });

  it('rejects disallowed extensions, supports safe upload/download, writes audit logs, and cleans up', async () => {
    const pool = getPool();
    const [campRows] = await pool.query<Array<{ id: number } & any>>(
      'SELECT id FROM campaigns ORDER BY id ASC LIMIT 1',
    );
    const campaignId = Number(campRows[0].id);

    await assert.rejects(
      () =>
        service.uploadDeliveryFile(
          campaignId,
          {
            fieldname: 'file',
            originalname: 'payload.exe',
            mimetype: 'application/octet-stream',
            size: 10,
            buffer: Buffer.from('MZ12345678'),
          },
          'EXE',
          null,
          adminUser,
        ),
      BadRequestException,
    );

    const csvPayload = 'email,company\nqa@example.com,QA Corp\n';
    const uploaded = await service.uploadDeliveryFile(
      campaignId,
      {
        fieldname: 'file',
        originalname: 'm6e2-qa-delivery.csv',
        mimetype: 'text/csv',
        size: Buffer.byteLength(csvPayload),
        buffer: Buffer.from(csvPayload, 'utf8'),
      },
      'CSV',
      'M6E-2 automated test',
      adminUser,
      '127.0.0.1',
    );
    createdFileIds.push(uploaded.id);
    assert.ok(uploaded.id > 0);
    assert.equal(uploaded.file_name, 'm6e2-qa-delivery.csv');
    assert.equal(uploaded.exists_on_disk, true);

    const downloaded = await service.downloadDeliveryFile(
      campaignId,
      uploaded.id,
      adminUser,
      '127.0.0.1',
    );
    createdPaths.push(downloaded.absolutePath);
    const diskBytes = await fs.readFile(downloaded.absolutePath, 'utf8');
    assert.equal(diskBytes, csvPayload);

    const [audits] = await pool.query<Array<{ id: number; action: string } & any>>(
      `SELECT id, action FROM dbms_audit_logs
       WHERE module_source = 'm6e_delivery_files' AND entity_id = ?
       ORDER BY id ASC`,
      [uploaded.id],
    );
    for (const a of audits) createdAuditIds.push(Number(a.id));
    assert.ok(audits.some((a: { action: string }) => a.action === 'upload_delivery_file'));
    assert.ok(audits.some((a: { action: string }) => a.action === 'download_delivery_file'));

    await assert.rejects(
      () => service.downloadDeliveryFile(campaignId, 99999999, adminUser),
      NotFoundException,
    );
  });
});
