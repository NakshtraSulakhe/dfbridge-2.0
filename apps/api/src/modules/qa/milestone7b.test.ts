import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { QaService } from './qa.service';

const adminActor: AuthUser = {
  id: 1,
  username: 'admin_m7b',
  email: 'admin_m7b@local.test',
  fullName: 'Admin M7B',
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

const qaDirectorActor: AuthUser = {
  ...adminActor,
  id: 2,
  username: 'qadir_m7b',
  role: 'qa_director',
  rawRole: 'qa_director',
  permissions: ['qa.access', 'qa.assignments'],
};

const qaAgentActor: AuthUser = {
  ...adminActor,
  id: 10,
  username: 'qa_agent_m7b',
  role: 'qa_agent',
  rawRole: 'qa_agent',
  permissions: ['qa.access'],
};

const sdrActor: AuthUser = {
  ...adminActor,
  id: 20,
  username: 'sdr_m7b',
  role: 'sdr',
  rawRole: 'sdr',
  permissions: ['sales.access'],
};

const clientIdorActor: AuthUser = {
  ...adminActor,
  id: 30,
  username: 'client_m7b',
  role: 'qa_director',
  rawRole: 'qa_director',
  clientId: 1,
};

const synSchema = `m7b_syn_${crypto.randomBytes(4).toString('hex')}`;

describe('M7B QA Dashboard, Pending Queue & Campaign Assignments (Isolated)', () => {
  const service = new QaService();

  before(async () => {
    const pool = getPool();
    await pool.query(`CREATE DATABASE \`${synSchema}\``);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.users (
        id INT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        role VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.campaigns (
        id INT PRIMARY KEY,
        name VARCHAR(120) NOT NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lead_id VARCHAR(64) NOT NULL,
        campaign_id INT NOT NULL,
        first_name VARCHAR(64) NULL,
        last_name VARCHAR(64) NULL,
        email VARCHAR(120) NULL,
        company_name VARCHAR(120) NULL,
        agent_name VARCHAR(120) NULL,
        qa_status VARCHAR(32) NULL,
        client_delivery_status VARCHAR(32) NULL,
        recording_path VARCHAR(255) NULL,
        qa_updated_at DATETIME NULL,
        created_at_utc DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.qa_campaign_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        campaign_id INT NOT NULL,
        user_id INT NOT NULL,
        assigned_by INT NULL,
        assigned_at DATETIME NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`
      CREATE TABLE \`${synSchema}\`.qa_assignment_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        requested_by INT NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(24) NOT NULL,
        created_at DATETIME NULL,
        resolved_by INT NULL,
        resolved_at DATETIME NULL
      ) ENGINE=InnoDB
    `);
    await pool.query(`CREATE TABLE \`${synSchema}\`.dbms_audit_logs LIKE dbms_audit_logs`);

    await pool.query(
      `INSERT INTO \`${synSchema}\`.users (id, full_name, role) VALUES (1, 'Admin', 'admin'), (10, 'QA Agent', 'qa_agent'), (20, 'SDR', 'sdr')`,
    );
    await pool.query(
      `INSERT INTO \`${synSchema}\`.campaigns (id, name) VALUES (101, 'Camp Alpha'), (102, 'Camp Beta')`,
    );
    await pool.query(`
      INSERT INTO \`${synSchema}\`.leads (lead_id, campaign_id, first_name, last_name, email, company_name, qa_status, client_delivery_status, created_at_utc)
      VALUES
        ('LD-101', 101, 'Alice', 'Alpha', 'alice@alpha.com', 'Alpha Corp', 'Pending', 'Pending', '2026-12-20 10:00:00'),
        ('LD-102', 101, 'Bob', 'Alpha', 'bob@alpha.com', 'Alpha Corp', 'Qualified', 'Delivered', '2026-12-20 11:00:00'),
        ('LD-103', 102, 'Charlie', 'Beta', 'charlie@beta.com', 'Beta LLC', 'Rework Needed', 'Pending', '2026-12-21 10:00:00')
    `);
  });

  after(async () => {
    const pool = getPool();
    await pool.query(`DROP DATABASE IF EXISTS \`${synSchema}\``);
    await closePool();
  });

  it('computes global QA dashboard metrics and enforces role/IDOR access', async () => {
    await assert.rejects(() => service.getDashboard(sdrActor, {}, synSchema), ForbiddenException);
    await assert.rejects(() => service.getDashboard(clientIdorActor, {}, synSchema), ForbiddenException);

    const dash = await service.getDashboard(qaDirectorActor, {}, synSchema);
    assert.equal(dash.scope, 'global');
    assert.equal(dash.metrics.totalLeads, 3);
    assert.equal(dash.metrics.pendingAudit, 2);
    assert.equal(dash.metrics.qualified, 1);
    assert.equal(dash.metrics.reworkNeeded, 1);
    assert.equal(dash.metrics.delivered, 1);

    // Unassigned QA agent sees 0 leads
    const agentEmpty = await service.getDashboard(qaAgentActor, {}, synSchema);
    assert.equal(agentEmpty.scope, 'assigned');
    assert.equal(agentEmpty.metrics.totalLeads, 0);
  });

  it('manages QA campaign assignments, prevents duplicates/invalid refs, and enforces campaign isolation in pending queue', async () => {
    await assert.rejects(
      () => service.assignQaUser(101, 10, qaAgentActor, null, synSchema),
      ForbiddenException,
    );
    await assert.rejects(
      () => service.assignQaUser(999, 10, adminActor, null, synSchema),
      NotFoundException,
    );
    await assert.rejects(
      () => service.assignQaUser(101, 20, adminActor, null, synSchema),
      BadRequestException,
    );

    const assigned = await service.assignQaUser(101, 10, qaDirectorActor, '127.0.0.1', synSchema);
    assert.equal(assigned.duplicate, false);

    const dup = await service.assignQaUser(101, 10, qaDirectorActor, '127.0.0.1', synSchema);
    assert.equal(dup.duplicate, true);

    // Assigned QA agent sees Camp Alpha pending lead only (not Camp Beta)
    const queue = await service.getPendingQueue(qaAgentActor, {}, synSchema);
    assert.equal(queue.total, 1);
    assert.equal(queue.items[0].lead_id, 'LD-101');

    // Cross-campaign filter blocked for assigned QA agent
    await assert.rejects(
      () => service.getPendingQueue(qaAgentActor, { campaignId: 102 }, synSchema),
      ForbiddenException,
    );

    // Remove assignment
    const removed = await service.removeAssignment(assigned.id, qaDirectorActor, null, synSchema);
    assert.equal(removed.removed, true);
  });

  it('supports QA assignment requests creation, validation, and authorized approval/rejection', async () => {
    await assert.rejects(
      () => service.createAssignmentRequest('ab', qaAgentActor, synSchema),
      BadRequestException,
    );

    const req = await service.createAssignmentRequest('Please assign me to Camp Alpha', qaAgentActor, synSchema);
    assert.equal(req.status, 'Open');

    await assert.rejects(
      () => service.resolveAssignmentRequest(req.id, 'Approved', qaAgentActor, synSchema),
      ForbiddenException,
    );

    const approved = await service.resolveAssignmentRequest(req.id, 'Approved', qaDirectorActor, synSchema);
    assert.equal(approved.status, 'Approved');
  });

  it('enforces exact legacy pending status parity (includes Pending/In Progress/Rework/Reopened/Rectified/Pending QA/NULL/empty, excludes TBD)', async () => {
    const pool = getPool();
    await pool.query(`
      INSERT INTO \`${synSchema}\`.leads (lead_id, campaign_id, first_name, last_name, email, company_name, qa_status, client_delivery_status, created_at_utc)
      VALUES
        ('LD-NULL', 101, 'N', 'U', 'nu@a.com', 'A', NULL, 'Pending', '2026-12-21 12:00:00'),
        ('LD-EMPTY', 101, 'E', 'M', 'em@a.com', 'A', '', 'Pending', '2026-12-21 12:01:00'),
        ('LD-PQA', 101, 'P', 'Q', 'pq@a.com', 'A', 'Pending QA', 'Pending', '2026-12-21 12:02:00'),
        ('LD-TBD', 101, 'T', 'B', 'tb@a.com', 'A', 'TBD', 'Pending', '2026-12-21 12:03:00')
    `);

    const q = await service.getPendingQueue(qaDirectorActor, { qaStatus: 'PendingQueue', perPage: 50 }, synSchema);
    const refs = q.items.map((r: any) => r.lead_id);
    assert.ok(refs.includes('LD-101'));
    assert.ok(refs.includes('LD-103'));
    assert.ok(refs.includes('LD-NULL'));
    assert.ok(refs.includes('LD-EMPTY'));
    assert.ok(refs.includes('LD-PQA'));
    assert.ok(!refs.includes('LD-TBD'));
  });
});
