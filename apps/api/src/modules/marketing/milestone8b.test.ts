import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { MarketingService } from './marketing.service';

describe('Milestone 8B — Marketing Operations & Delivery Verification', () => {
  it('enforces dashboard & email directory campaign scoping', async () => {
    const service = new MarketingService();
    const adminUser: any = { id: 1, role: 'admin' };
    const unassignedUser: any = { id: 999991, role: 'marketing_executive' };

    const adminDash = await service.getDashboard(adminUser, {});
    assert.ok(adminDash.totals.totalLeads > 0);

    const unassignedDash = await service.getDashboard(unassignedUser, {});
    assert.equal(unassignedDash.totals.totalLeads, 0);

    const unassignedList = await service.getEmailLeads(unassignedUser, {});
    assert.equal(unassignedList.items.length, 0);
  });

  it('validates email statuses, filters, and Bounced auto-disqualification without changing client_delivery_status', async () => {
    const service = new MarketingService();
    const db = getPool();
    const ts = Date.now();
    let leadId = 0;

    try {
      const [[camp]]: any = await db.query(`SELECT id FROM campaigns LIMIT 1`);
      const [lRes]: any = await db.execute(
        `INSERT INTO leads (lead_id, campaign_id, email, created_by, qa_status, client_delivery_status, created_at)
         VALUES (?, ?, ?, 1, 'Qualified', 'Pending', NOW())`,
        [`LDM8B${ts}`, Number(camp.id), `m8b_${ts}@example.com`],
      );
      leadId = Number(lRes.insertId);
      const adminUser: any = { id: 1, role: 'admin' };

      await assert.rejects(
        () => service.updateEmailLead(adminUser, leadId, { email_status: 'InvalidStatus' }),
        BadRequestException,
      );

      const delivered = await service.updateEmailLead(adminUser, leadId, {
        email_status: 'Delivered',
        email_status_comment: 'Inbox confirmed',
      });
      assert.equal(delivered.email_status, 'Delivered');
      assert.equal(delivered.qa_status, 'Qualified');
      assert.equal(delivered.client_delivery_status, 'Pending');

      const filtered = await service.getEmailLeads(adminUser, {
        search: `LDM8B${ts}`,
        emailStatus: 'Delivered',
        deliveryStatus: 'Pending',
      });
      assert.equal(filtered.items.length, 1);

      const bounced = await service.updateEmailLead(adminUser, leadId, {
        email_status: 'Bounced',
        email_status_comment: '550 user unknown',
      });
      assert.equal(bounced.email_status, 'Bounced');
      assert.equal(bounced.qa_status, 'Disqualified');
      assert.equal(bounced.qa_comment, 'Email bounced: 550 user unknown');
      assert.equal(bounced.client_delivery_status, 'Pending');
    } finally {
      if (leadId > 0) {
        await db.execute(`DELETE FROM lead_activity WHERE lead_id = ?`, [leadId]);
        await db.execute(`DELETE FROM leads WHERE id = ?`, [leadId]);
      }
    }
  });

  it('enforces delivery authorization, transition validation, missing lead handling, and activity logging', async () => {
    const service = new MarketingService();
    const db = getPool();
    const ts = Date.now();
    let leadId = 0;

    try {
      const [[camp]]: any = await db.query(`SELECT id FROM campaigns LIMIT 1`);
      const [lRes]: any = await db.execute(
        `INSERT INTO leads (lead_id, campaign_id, email, created_by, qa_status, client_delivery_status, created_at)
         VALUES (?, ?, ?, 1, 'Qualified', 'Pending', NOW())`,
        [`LDM8BDEL${ts}`, Number(camp.id), `m8b_del_${ts}@example.com`],
      );
      leadId = Number(lRes.insertId);
      const adminUser: any = { id: 1, role: 'admin' };
      const agentUser: any = { id: 999992, role: 'agent' };
      const qaUser: any = { id: 999993, role: 'qa_analyst' };

      await assert.rejects(
        () => service.updateDeliveryStatus(agentUser, leadId, { client_delivery_status: 'Delivered' }),
        ForbiddenException,
      );
      await assert.rejects(
        () => service.updateDeliveryStatus(qaUser, leadId, { client_delivery_status: 'Delivered' }),
        ForbiddenException,
      );
      await assert.rejects(
        () => service.updateDeliveryStatus(adminUser, leadId, { client_delivery_status: 'Invalid' }),
        BadRequestException,
      );
      await assert.rejects(
        () => service.updateDeliveryStatus(adminUser, 999999999, { client_delivery_status: 'Delivered' }),
        NotFoundException,
      );

      const deliv = await service.updateDeliveryStatus(adminUser, leadId, {
        client_delivery_status: 'Delivered',
        comment: 'M8B synthetic test',
      });
      assert.equal(deliv.client_delivery_status, 'Delivered');

      const [acts]: any = await db.query(
        `SELECT action FROM lead_activity WHERE lead_id = ? AND action = 'delivery_status_updated'`,
        [leadId],
      );
      assert.equal(acts.length, 1);
    } finally {
      if (leadId > 0) {
        await db.execute(`DELETE FROM lead_activity WHERE lead_id = ?`, [leadId]);
        await db.execute(`DELETE FROM leads WHERE id = ?`, [leadId]);
      }
      await closePool().catch(() => {});
    }
  });
});
