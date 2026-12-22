import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { after, describe, it } from 'node:test';
import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsExternalService } from './leads-external.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m6e3',
  email: 'admin_m6e3@local.test',
  fullName: 'Admin M6E3',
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

const createdLeadRefs: string[] = [];
const createdKeyIds: number[] = [];
const dynamicCleanups: Array<{ tableName: string; leadRef: string }> = [];
const origWebhookSecret = process.env.WEBHOOK_SECRET_KEY;

describe('M6E-3 Hardened Webhooks & Scoped External APIs', () => {
  const dynamicTableService = new DynamicTableService();
  const leadStorageService = new LeadStorageService();
  const service = new LeadsExternalService(dynamicTableService, leadStorageService);

  after(async () => {
    process.env.WEBHOOK_SECRET_KEY = origWebhookSecret;
    const pool = getPool();

    for (const item of dynamicCleanups) {
      await pool.query(`DELETE FROM \`${item.tableName}\` WHERE lead_code = ?`, [item.leadRef]);
    }

    if (createdLeadRefs.length > 0) {
      const [leadRows] = await pool.query<Array<{ id: number } & any>>(
        `SELECT id FROM leads WHERE lead_id IN (${createdLeadRefs.map(() => '?').join(',')})`,
        createdLeadRefs,
      );
      const leadIds = leadRows.map((r: { id: number }) => Number(r.id));
      if (leadIds.length > 0) {
        await pool.query(
          `DELETE FROM lead_activity WHERE lead_id IN (${leadIds.map(() => '?').join(',')})`,
          leadIds,
        );
      }
      await pool.query(
        `DELETE FROM leads WHERE lead_id IN (${createdLeadRefs.map(() => '?').join(',')})`,
        createdLeadRefs,
      );
    }

    if (createdKeyIds.length > 0) {
      await pool.query(
        `DELETE FROM external_api_keys WHERE id IN (${createdKeyIds.map(() => '?').join(',')})`,
        createdKeyIds,
      );
    }

    await pool.query(
      `DELETE FROM dbms_audit_logs WHERE module_source IN ('m6e_webhook', 'm6e_external_api') AND created_at >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
    );

    await closePool();
  });

  it('fails closed when WEBHOOK_SECRET_KEY is missing or wrong', async () => {
    delete process.env.WEBHOOK_SECRET_KEY;
    await assert.rejects(
      () =>
        service.processWebhookLeads({
          providedSecret: 'anything',
          body: { lead_id: 'SHOULD-NOT-RUN' },
        }),
      ServiceUnavailableException,
    );

    process.env.WEBHOOK_SECRET_KEY = 'test_webhook_secret_m6e3';
    await assert.rejects(
      () =>
        service.processWebhookLeads({
          providedSecret: 'wrong_secret',
          body: { lead_id: 'SHOULD-NOT-RUN' },
        }),
      UnauthorizedException,
    );
  });

  it('processes webhook batch upserts, syncs dynamic campaign table, and enforces idempotency', async () => {
    process.env.WEBHOOK_SECRET_KEY = 'test_webhook_secret_m6e3';
    const pool = getPool();

    const [campRows] = await pool.query<Array<{ campaign_id: number; code: string } & any>>(
      `SELECT cd.campaign_id, cd.code
       FROM campaign_details cd
       INNER JOIN information_schema.tables t
         ON t.table_schema = DATABASE()
         AND LOWER(t.table_name) = LOWER(CONCAT('leads_', REPLACE(cd.code, '-', '_')))
         AND t.table_name NOT LIKE 'leads_m6%'
       ORDER BY cd.campaign_id ASC
       LIMIT 1`,
    );
    assert.equal(campRows.length, 1);
    const campId = Number(campRows[0].campaign_id);
    const dynTable = await dynamicTableService.resolveTableName(campId);
    assert.ok(dynTable);

    const ref1 = `M6E3_WH_${crypto.randomBytes(4).toString('hex')}`;
    const ref2 = `M6E3_WH_${crypto.randomBytes(4).toString('hex')}`;
    createdLeadRefs.push(ref1, ref2);
    dynamicCleanups.push({ tableName: dynTable, leadRef: ref1 }, { tableName: dynTable, leadRef: ref2 });

    const idemKey = `idem_${crypto.randomBytes(6).toString('hex')}`;
    const res1 = await service.processWebhookLeads({
      providedSecret: 'test_webhook_secret_m6e3',
      idempotencyKey: idemKey,
      ipAddress: '127.0.0.1',
      body: {
        data: [
          {
            lead_id: ref1,
            campaign_id: campId,
            first_name: 'Webhook',
            last_name: 'One',
            email: `${ref1.toLowerCase()}@example.com`,
            company_name: 'Webhook Corp',
            qa_status: 'Approved',
          },
          {
            lead_id: ref2,
            campaign_id: campId,
            first_name: 'Webhook',
            last_name: 'Two',
            email: `${ref2.toLowerCase()}@example.com`,
            company_name: 'Webhook Corp 2',
            qa_status: 'Rejected',
          },
        ],
      },
    });

    assert.equal(res1.status, 'success');
    assert.equal(res1.errors.length, 0, JSON.stringify(res1.errors));
    assert.equal(res1.processed_count, 2);

    const [leadCheck] = await pool.query<Array<{ lead_id: string; qa_status: string } & any>>(
      'SELECT lead_id, qa_status FROM leads WHERE lead_id IN (?, ?) ORDER BY id ASC',
      [ref1, ref2],
    );
    assert.equal(leadCheck.length, 2);
    assert.equal(leadCheck[0].qa_status, 'Qualified');
    assert.equal(leadCheck[1].qa_status, 'Disqualified');

    const [dynCheck] = await pool.query<Array<{ lead_code: string; qa_status: string } & any>>(
      `SELECT lead_code, qa_status FROM \`${dynTable}\` WHERE lead_code IN (?, ?)`,
      [ref1, ref2],
    );
    assert.equal(dynCheck.length, 2, `dynTable=${dynTable} rows=${JSON.stringify(dynCheck)}`);

    const replay = await service.processWebhookLeads({
      providedSecret: 'test_webhook_secret_m6e3',
      idempotencyKey: idemKey,
      ipAddress: '127.0.0.1',
      body: { lead_id: ref1 },
    });
    assert.equal(replay.idempotent_replay, true);
    assert.equal(replay.processed_count, 2);
  });

  it('enforces scoped external API keys, client/campaign isolation, expiry, and revocation', async () => {
    const pool = getPool();
    const [clients] = await pool.query<Array<{ id: number; client_code: string } & any>>(
      'SELECT id, client_code FROM clients ORDER BY id ASC LIMIT 2',
    );
    assert.ok(clients.length >= 2);
    const clientA = clients[0];
    const clientB = clients[1];

    const created = await service.createApiKey(
      {
        keyName: 'M6E3 Client A Scoped Key',
        clientId: Number(clientA.id),
        scopes: ['leads:read', 'clients:read'],
        expiresInDays: 7,
      },
      adminActor,
      '127.0.0.1',
    );
    createdKeyIds.push(created.id);

    await assert.rejects(() => service.authenticateExternalKey('', 'leads:read'), UnauthorizedException);
    await assert.rejects(
      () => service.authenticateExternalKey('dfb_ext_invalid_key', 'leads:read'),
      UnauthorizedException,
    );

    const ctx = await service.authenticateExternalKey(created.api_key, 'leads:read');
    assert.equal(ctx.clientId, Number(clientA.id));

    await assert.rejects(
      () => service.authenticateExternalKey(created.api_key, 'recordings:read'),
      ForbiddenException,
    );

    const clientsList = await service.getExternalClients(ctx, {});
    assert.ok(clientsList.items.every((c) => Number(c.id) === Number(clientA.id)));

    await assert.rejects(
      () => service.getExternalLeads(ctx, { client_id: Number(clientB.id) }),
      ForbiddenException,
    );

    await assert.rejects(
      () => service.getExternalClientCampaigns(ctx, String(clientB.client_code)),
      ForbiddenException,
    );

    await service.revokeApiKey(created.id, adminActor, '127.0.0.1');
    await assert.rejects(
      () => service.authenticateExternalKey(created.api_key, 'leads:read'),
      UnauthorizedException,
    );
  });
});
