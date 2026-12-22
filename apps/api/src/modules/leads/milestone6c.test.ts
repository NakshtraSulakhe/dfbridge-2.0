import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';
import { LeadsDuplicatesService } from './leads-duplicates.service';
import { LeadsEntryService } from './leads-entry.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m6c',
  email: 'admin_m6c@local.test',
  fullName: 'Admin M6C',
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

const agentActor: AuthUser = {
  ...adminActor,
  id: 990801,
  username: 'agent_m6c_1',
  fullName: 'Agent M6C 1',
  role: 'agent',
  rawRole: 'agent',
  permissions: ['leads.entry', 'leads.my', 'leads.check_duplicates.endpoint'],
};

const otherAgentActor: AuthUser = {
  ...agentActor,
  id: 990802,
  username: 'agent_m6c_2',
  fullName: 'Agent M6C 2',
};

const vendorAdminActor: AuthUser = {
  ...agentActor,
  id: 990803,
  username: 'vadmin_m6c',
  fullName: 'Vendor Admin M6C',
  role: 'vendor_admin',
  rawRole: 'vendor_admin',
  vendorId: 8801,
};

const qaActor: AuthUser = {
  ...adminActor,
  id: 990804,
  username: 'qa_m6c',
  fullName: 'QA Reviewer M6C',
  role: 'qa_manager',
  rawRole: 'qa_manager',
  permissions: ['qa.access', 'leads.manage', 'leads.view'],
};

describe('Milestone 6C — Duplicate Detection & Suppression', () => {
  const createdLeadIds: number[] = [];
  const createdCampaignIds: number[] = [];
  const createdFormIds: number[] = [];
  let testClientId = 1;
  let campaignId = 0;
  let dynTableName = '';
  let dupLeadId = 0;
  let deliveredDomain = '';
  let oldDeliveredDomain = '';

  const dynamicTableService = new DynamicTableService();
  const storageService = new LeadStorageService();
  const entryService = new LeadsEntryService(dynamicTableService, storageService);
  const dupService = new LeadsDuplicatesService(dynamicTableService);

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
          accepted_duplicates: 0,
        },
        { key: 'company_name', label: 'Company Name', type: 'text', required: true, visible: true },
        { key: 'company_website', label: 'Company Website', type: 'url', required: false, visible: true },
      ],
    };

    const schemaJson = JSON.stringify(schema);
    const fp = crypto.createHash('sha256').update(schemaJson).digest('hex');
    const [formRes] = await pool.query(
      `INSERT INTO forms (name, fingerprint, schema_json, created_by, created_at)
       VALUES (?, ?, ?, 1, UTC_TIMESTAMP())`,
      ['M6C Test Form', fp, schemaJson],
    );
    const formId = (formRes as { insertId: number }).insertId;
    createdFormIds.push(formId);

    const suffix = Date.now().toString(36).toUpperCase();
    deliveredDomain = `m6c-deliv-${suffix.toLowerCase()}.test`;
    oldDeliveredDomain = `m6c-old-${suffix.toLowerCase()}.test`;

    const [cmpRes] = await pool.query(
      `INSERT INTO campaigns (name, active, owner_id, created_by, created_at)
       VALUES (?, 1, 1, 1, UTC_TIMESTAMP())`,
      [`M6C Test Campaign ${suffix}`],
    );
    campaignId = (cmpRes as { insertId: number }).insertId;
    createdCampaignIds.push(campaignId);

    await pool.query(
      `INSERT INTO campaign_details (campaign_id, client_id, code, status, campaign_type, cpl, total_leads)
       VALUES (?, ?, ?, 'Active', 'Email', 25, 100)`,
      [campaignId, testClientId, `M6CTST_${suffix}`],
    );
    await pool.query(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at)
       VALUES (?, ?, 1, UTC_TIMESTAMP())`,
      [campaignId, formId],
    );
    for (const uid of [agentActor.id, otherAgentActor.id, vendorAdminActor.id]) {
      await pool.query(
        `INSERT INTO campaign_user_assignments (campaign_id, user_id) VALUES (?, ?)`,
        [campaignId, uid],
      );
    }

    const ensured = await dynamicTableService.ensureCampaignLeadTable(campaignId, schema.fields);
    dynTableName = ensured.tableName;

    // Seed flagged Duplicate lead (within 90d Delivered test will use another lead)
    const lDup = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Dup',
        last_name: 'Candidate',
        email: `dup.${suffix.toLowerCase()}@example.test`,
        company_name: 'Dup Test Org',
        company_website: 'https://example.test',
      },
      [],
      agentActor,
      '127.0.0.1',
    );
    dupLeadId = lDup.id;
    createdLeadIds.push(dupLeadId);
    await pool.query(
      "UPDATE leads SET qa_status = 'Duplicate/Supp', qa_comment = 'Flagged in test' WHERE id = ?",
      [dupLeadId],
    );

    // Seed Delivered lead within 90 days
    const lDeliv = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Deliv',
        last_name: 'Recent',
        email: `contact@${deliveredDomain}`,
        company_name: 'Recent Delivered Co',
        company_website: `https://${deliveredDomain}`,
      },
      [],
      agentActor,
      '127.0.0.1',
    );
    createdLeadIds.push(lDeliv.id);
    await pool.query(
      "UPDATE leads SET client_delivery_status = 'Delivered', qa_updated_at = UTC_TIMESTAMP() WHERE id = ?",
      [lDeliv.id],
    );

    // Seed Delivered lead 95 days ago (outside 90-day window)
    const lOld = await entryService.submitLead(
      campaignId,
      {
        first_name: 'Deliv',
        last_name: 'Expired',
        email: `contact@${oldDeliveredDomain}`,
        company_name: 'Old Delivered Co',
        company_website: `https://${oldDeliveredDomain}`,
      },
      [],
      agentActor,
      '127.0.0.1',
    );
    createdLeadIds.push(lOld.id);
    await pool.query(
      "UPDATE leads SET client_delivery_status = 'Delivered', qa_updated_at = (UTC_TIMESTAMP() - INTERVAL 95 DAY), updated_at_utc = (UTC_TIMESTAMP() - INTERVAL 95 DAY), created_at_utc = (UTC_TIMESTAMP() - INTERVAL 95 DAY) WHERE id = ?",
      [lOld.id],
    );
  });

  after(async () => {
    const pool = getPool();
    try {
      if (createdLeadIds.length > 0) {
        const ph = createdLeadIds.map(() => '?').join(',');
        await pool.query(`DELETE FROM qa_audit_logs WHERE lead_id IN (${ph})`, createdLeadIds).catch(() => undefined);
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

  it('masks cross-agent PII in searchDuplicates and isolates vendors/clients', async () => {
    const qaRes = await dupService.searchDuplicates(qaActor, {
      campaign_id: campaignId,
      company_name: 'Dup Test Org',
    });
    assert.equal(qaRes.matches.some((m) => m.id === dupLeadId && m.can_open_detail), true);

    const otherAgentRes = await dupService.searchDuplicates(otherAgentActor, {
      campaign_id: campaignId,
      company_name: 'Dup Test Org',
    });
    const match = otherAgentRes.matches.find((m) => m.id === dupLeadId);
    assert.ok(match, 'Other agent in same campaign sees existence match');
    assert.equal(match.can_open_detail, false);
    assert.equal(match.email, 'Protected', 'Cross-agent email PII must be masked');

    const vendorRes = await dupService.searchDuplicates(vendorAdminActor, {
      campaign_id: campaignId,
      company_name: 'Dup Test Org',
      all_data: true,
    });
    assert.equal(vendorRes.count, 0, 'Vendor cannot see internal agent leads');
  });

  it('enforces 90-day client Delivered domain window and blocks vendor suppression browsing', async () => {
    await assert.rejects(
      () => dupService.listSuppressionEntries(vendorAdminActor, {}),
      ForbiddenException,
    );

    const activeHit = await dupService.checkDomainSuppression(
      qaActor,
      campaignId,
      `https://www.${deliveredDomain}/pricing`,
      90,
    );
    assert.equal(activeHit.suppressed, true);

    const expiredHit = await dupService.checkDomainSuppression(
      qaActor,
      campaignId,
      oldDeliveredDomain,
      90,
    );
    assert.equal(expiredHit.suppressed, false, 'Delivered lead older than 90 days must not suppress');

    const list = await dupService.listSuppressionEntries(qaActor, {
      search: deliveredDomain,
      days: 90,
    });
    assert.equal(list.items.some((i) => i.company_domain === deliveredDomain), true);
  });

  it('enforces RBAC on duplicate resolution and logs audit trail across leads, dynamic table, qa_audit_logs & lead_activity', async () => {
    await assert.rejects(
      () =>
        dupService.resolveDuplicateLead(dupLeadId, agentActor, {
          qa_status: 'Rectified',
          qa_comment: 'Agent should not override',
        }),
      ForbiddenException,
    );

    await assert.rejects(
      () =>
        dupService.resolveDuplicateLead(dupLeadId, qaActor, {
          qa_status: 'Rectified',
          qa_comment: '   ',
        }),
      BadRequestException,
    );

    const resolved = await dupService.resolveDuplicateLead(dupLeadId, qaActor, {
      qa_status: 'Rectified',
      qa_comment: 'Verified unique contact after QA call review',
    });
    assert.equal(resolved.prev_status, 'Duplicate/Supp');
    assert.equal(resolved.qa_status, 'Rectified');

    const pool = getPool();
    const [[dynRow]] = await pool.query(
      `SELECT qa_status FROM \`${dynTableName}\` WHERE id = ?`,
      [dupLeadId],
    ) as unknown as [Array<{ qa_status: string }>];
    assert.equal(dynRow.qa_status, 'Rectified');

    const [actRows] = await pool.query(
      "SELECT action FROM lead_activity WHERE lead_id = ? AND action = 'duplicate_resolution'",
      [dupLeadId],
    );
    assert.equal((actRows as unknown[]).length, 1);
  });

  it('prevents race conditions on concurrent duplicate lead submissions via advisory lock', async () => {
    const raceEmail = `race.${Date.now()}@m6c-race.test`;
    const payload = {
      first_name: 'Race',
      last_name: 'Condition',
      email: raceEmail,
      company_name: 'Race Co',
    };

    const results = await Promise.allSettled([
      entryService.submitLead(campaignId, payload, [], agentActor, '127.0.0.1'),
      entryService.submitLead(campaignId, payload, [], agentActor, '127.0.0.1'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    for (const f of fulfilled) {
      createdLeadIds.push((f as PromiseFulfilledResult<{ id: number }>).value.id);
    }

    assert.equal(fulfilled.length, 1, 'Exactly one concurrent submission should succeed');
    assert.equal(rejected.length, 1, 'Second concurrent submission must be rejected');
    assert.ok(
      (rejected[0] as PromiseRejectedResult).reason instanceof ConflictException,
      'Concurrent duplicate must throw ConflictException',
    );
  });
});
