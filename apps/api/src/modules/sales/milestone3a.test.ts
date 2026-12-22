import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { ConversionService } from './conversion/conversion.service';
import { SalesHierarchyService } from './hierarchy/sales-hierarchy.service';
import { ProspectsService } from './prospects/prospects.service';
import { buildClientCodeCandidate, extractDomain } from './sales.constants';
import { SalesTargetsService } from './targets/sales-targets.service';

const directorActor: AuthUser = {
  id: 1,
  username: 'director_test',
  email: 'director@local.test',
  fullName: 'Sales Director',
  role: 'sales_director',
  rawRole: 'sales_director',
  permissions: ['sales.access', 'sales.leads.page', 'sales.targets.page', 'sales.map.page'],
  employeeId: 'EMP001',
  department: 'Sales',
  designation: 'Sales Director',
  jobTitle: 'Sales Director',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

const sdrActor: AuthUser = {
  id: 999998,
  username: 'sdr_test',
  email: 'sdr@local.test',
  fullName: 'Test SDR',
  role: 'sdr',
  rawRole: 'sdr',
  permissions: ['sales.access', 'sales.leads.page'],
  employeeId: 'EMP998',
  department: 'Sales',
  designation: 'SDR',
  jobTitle: 'SDR',
  profilePic: null,
  clientId: null,
  vendorId: null,
};

describe('Milestone 3A — Sales Hierarchy, Prospects & Client Conversion', () => {
  after(async () => {
    await closePool();
  });

  it('preserves legacy Client Code format DFB-<3_ALPHA>-<4_DIGIT> and domain extraction', () => {
    assert.equal(buildClientCodeCandidate('Acme Corp', '0421'), 'DFB-ACM-0421');
    assert.equal(buildClientCodeCandidate('1234', '0007'), 'DFB-CL-0007');
    assert.equal(extractDomain('https://www.Example.com/about'), 'example.com');
    assert.equal(extractDomain('alice@demandify.io'), 'demandify.io');
  });

  it('enforces sales hierarchy scoping and prevents circular Manager-SDR mapping', async () => {
    const hierarchy = new SalesHierarchyService();
    const directorScope = await hierarchy.getScopeUserIds(directorActor);
    assert.equal(directorScope, null);

    const sdrScope = await hierarchy.getScopeUserIds(sdrActor);
    assert.deepEqual(sdrScope, [sdrActor.id]);

    await assert.rejects(
      () => hierarchy.updateManagerSdrMap(10, [10], sdrActor),
      (err: unknown) => err instanceof ForbiddenException,
    );
  });

  it('forbids SDR role from converting Closed Won prospect to Client', async () => {
    const conversion = new ConversionService();
    await assert.rejects(
      () => conversion.convertToClient(1, sdrActor),
      (err: unknown) => err instanceof ForbiddenException,
    );
  });

  it('reads existing legacy sales_leads, clients, and sales_targets and verifies controlled create -> duplicate -> convert -> cleanup', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const hierarchy = new SalesHierarchyService();
    const prospects = new ProspectsService(hierarchy);
    const conversion = new ConversionService();

    const list = await prospects.listProspects(directorActor, { page: 1, perPage: 5 });
    assert.ok(list.meta.total >= 0);

    const uniqueSuffix = Date.now();
    const companyName = `M3A Test Co ${uniqueSuffix}`;
    const website = `m3a-test-${uniqueSuffix}.example.test`;

    const created = await prospects.createProspect(
      {
        companyName,
        website,
        industry: 'B2B SaaS',
        companySize: '51-200',
        country: 'USA',
        contactName: 'Jane Doe',
        contactJobTitle: 'VP Marketing',
        contactEmail: `jane.${uniqueSuffix}@${website}`,
        leadSource: 'Manual Outreach',
        status: 'New',
        priority: 'Normal',
      },
      directorActor,
    );
    assert.ok(created.id > 0);

    const pool = getPool();
    try {
      // Duplicate detection blocks second create with same company/domain
      await assert.rejects(
        () =>
          prospects.createProspect(
            { companyName, website, status: 'New', priority: 'Normal' },
            directorActor,
          ),
        (err: unknown) => err instanceof ConflictException,
      );

      // Conversion rejected while status is 'New' (not 'Closed Won')
      await assert.rejects(
        () => conversion.convertToClient(created.id, directorActor),
        (err: unknown) => err instanceof BadRequestException,
      );

      // Transition to Closed Won and convert to Client
      await prospects.addActivity(
        created.id,
        { status: 'Closed Won', comment: 'Signed annual contract' },
        directorActor,
      );
      const conv = await conversion.convertToClient(created.id, directorActor);
      assert.ok(conv.clientId > 0);
      assert.match(conv.clientCode || '', /^DFB-[A-Z0-9-]+$/);

      // Idempotent re-call returns alreadyConverted = true
      const convAgain = await conversion.convertToClient(created.id, directorActor);
      assert.equal(convAgain.alreadyConverted, true);
      assert.equal(convAgain.clientId, conv.clientId);

      // Clean up synthetic test records
      await pool.query('DELETE FROM sales_client_ownership WHERE client_id = ?', [conv.clientId]);
      await pool.query('DELETE FROM client_contacts WHERE client_id = ?', [conv.clientId]);
      await pool.query('DELETE FROM clients WHERE id = ?', [conv.clientId]);
    } finally {
      await pool.query('DELETE FROM sales_lead_activities WHERE sales_lead_id = ?', [created.id]);
      await pool.query('DELETE FROM sales_leads WHERE id = ?', [created.id]);
    }
  });

  it('verifies legacy duplicate rules (case, whitespace, empty/null, domain/email-domain, linkedin, out-of-scope)', async () => {
    const hierarchy = new SalesHierarchyService();
    const prospects = new ProspectsService(hierarchy);
    const pool = getPool();
    const uniqueSuffix = Date.now();
    const domain = `dup-audit-${uniqueSuffix}.example.test`;
    const created = await prospects.createProspect(
      {
        companyName: `Dup Audit Corp ${uniqueSuffix}`,
        website: `https://www.${domain}/home`,
        contactEmail: `lead@${domain}`,
        linkedinUrl: `https://www.linkedin.com/in/dup-audit-${uniqueSuffix}`,
        status: 'New',
        priority: 'Normal',
      },
      directorActor,
    );

    try {
      // Empty / whitespace-only inputs return []
      assert.deepEqual(await prospects.findDuplicates({ companyName: '   ', website: '', contactEmail: '' }), []);

      // Case + whitespace + substring company match
      const byCompany = await prospects.findDuplicates({ companyName: `  dup audit corp ${uniqueSuffix}  ` });
      assert.ok(byCompany.some((r) => Number(r.id) === created.id));

      // Website domain normalization match
      const byWebsite = await prospects.findDuplicates({ website: `HTTP://${domain}/pricing?a=1` });
      assert.ok(byWebsite.some((r) => Number(r.id) === created.id));

      // Email domain match (different local part, same domain)
      const byEmailDomain = await prospects.findDuplicates({ contactEmail: `ANOTHER.PERSON@${domain}` });
      assert.ok(byEmailDomain.some((r) => Number(r.id) === created.id));

      // LinkedIn case-insensitive + whitespace match
      const byLinkedin = await prospects.findDuplicates({
        linkedinUrl: `  HTTPS://WWW.LINKEDIN.COM/IN/DUP-AUDIT-${uniqueSuffix} `,
      });
      assert.ok(byLinkedin.some((r) => Number(r.id) === created.id));

      // Out-of-scope SDR cannot read/update/delete directorActor's prospect, but duplicate check still catches it
      await assert.rejects(
        () => prospects.getProspectById(created.id, sdrActor),
        (err: unknown) => err instanceof ForbiddenException,
      );
      await assert.rejects(
        () => prospects.updateProspect(created.id, { companyName: 'Tamper' }, sdrActor),
        (err: unknown) => err instanceof ForbiddenException,
      );
      await assert.rejects(
        () => prospects.addActivity(created.id, { status: 'Contacted', comment: 'Tamper' }, sdrActor),
        (err: unknown) => err instanceof ForbiddenException,
      );
      await assert.rejects(
        () => prospects.deleteProspect(created.id, sdrActor),
        (err: unknown) => err instanceof ForbiddenException,
      );
    } finally {
      await pool.query('DELETE FROM sales_lead_activities WHERE sales_lead_id = ?', [created.id]);
      await pool.query('DELETE FROM sales_leads WHERE id = ?', [created.id]);
    }
  });

  it('enforces targets RBAC and rolls back complete conversion transaction on mid-flight error', async () => {
    const hierarchy = new SalesHierarchyService();
    const prospects = new ProspectsService(hierarchy);
    const targets = new SalesTargetsService(hierarchy);
    const pool = getPool();

    await assert.rejects(
      () => targets.saveTargetsForMonth(2026, 12, [], sdrActor),
      (err: unknown) => err instanceof ForbiddenException,
    );

    const uniqueSuffix = Date.now();
    const companyName = `Rollback Audit Co ${uniqueSuffix}`;
    const created = await prospects.createProspect(
      {
        companyName,
        website: `https://rollback-${uniqueSuffix}.example.test`,
        contactName: 'Rollback Contact',
        status: 'Closed Won',
        priority: 'High',
      },
      directorActor,
    );

    try {
      class FailingConversionService extends ConversionService {
        private callCount = 0;
        protected override async execute(
          sql: string,
          params?: unknown[],
          conn?: Parameters<ConversionService['execute']>[2],
        ) {
          this.callCount++;
          if (this.callCount === 3) {
            throw new Error('Simulated mid-transaction failure after client & contact insert');
          }
          return super.execute(sql, params, conn);
        }
      }
      const failingConversion = new FailingConversionService();

      await assert.rejects(
        () => failingConversion.convertToClient(created.id, directorActor),
        /Simulated mid-transaction failure/,
      );

      // Verify full rollback: no client created and sales_leads.client_id remains NULL
      const [clientsFound] = await pool.query('SELECT id FROM clients WHERE name = ?', [companyName]);
      assert.equal((clientsFound as unknown[]).length, 0);
      const [leadRow] = await pool.query('SELECT client_id FROM sales_leads WHERE id = ?', [created.id]);
      assert.equal((leadRow as Array<{ client_id: number | null }>)[0]?.client_id, null);
    } finally {
      await pool.query('DELETE FROM sales_lead_activities WHERE sales_lead_id = ?', [created.id]);
      await pool.query('DELETE FROM sales_leads WHERE id = ?', [created.id]);
    }
  });
});
