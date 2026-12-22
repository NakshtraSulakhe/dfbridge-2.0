import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { SalesHierarchyService } from '../hierarchy/sales-hierarchy.service';
import {
  extractDomain,
  SALES_PRIORITIES,
  SALES_SOURCES,
  SALES_STATUSES,
} from '../sales.constants';

export interface ProspectInput {
  companyName: string;
  website?: string;
  industry?: string;
  companySize?: string;
  country?: string;
  contactName?: string;
  contactJobTitle?: string;
  contactEmail?: string;
  contactPhone?: string;
  linkedinUrl?: string;
  salesManagerId?: number | null;
  leadSource?: string;
  status?: string;
  priority?: string;
  nextFollowUpAt?: string | null;
  expectedOpportunitySize?: number | null;
  notes?: string;
}

@Injectable()
export class ProspectsService extends BaseRepository {
  constructor(private readonly hierarchyService: SalesHierarchyService) {
    super();
  }

  private async assertCanAccessLead(leadOwnerId: number, actor: AuthUser) {
    const scope = await this.hierarchyService.getScopeUserIds(actor);
    if (scope === null) return;
    if (!scope.includes(leadOwnerId)) {
      throw new ForbiddenException('You are not authorized to access this prospect record');
    }
  }

  /**
   * Exact port of findDuplicateSalesLeads() from includes/functions.php (line 6384).
   */
  async findDuplicates(
    data: { companyName?: string; website?: string; contactEmail?: string; linkedinUrl?: string },
    excludeId = 0,
  ) {
    const conds: string[] = [];
    const params: unknown[] = [];

    const company = (data.companyName || '').trim();
    const websiteDomain = extractDomain(data.website);
    const email = (data.contactEmail || '').trim().toLowerCase();
    const emailDomain = extractDomain(email);
    const linkedin = (data.linkedinUrl || '').trim().toLowerCase();

    if (company) {
      conds.push('sl.company_name LIKE ?');
      params.push(`%${company}%`);
    }
    if (websiteDomain) {
      conds.push('sl.website_domain = ?');
      params.push(websiteDomain);
    }
    if (emailDomain && email) {
      conds.push('(sl.contact_email_domain = ? OR LOWER(sl.contact_email) = ?)');
      params.push(emailDomain, email);
    } else if (emailDomain) {
      conds.push('sl.contact_email_domain = ?');
      params.push(emailDomain);
    } else if (email) {
      conds.push('LOWER(sl.contact_email) = ?');
      params.push(email);
    }
    if (linkedin) {
      conds.push('LOWER(sl.linkedin_url) = ?');
      params.push(linkedin);
    }

    if (conds.length === 0) return [];

    let sql = `SELECT sl.id, sl.company_name AS companyName, sl.status, sl.website,
                      sl.contact_email AS contactEmail, sl.linkedin_url AS linkedinUrl,
                      sl.country, o.full_name AS ownerName
               FROM sales_leads sl
               LEFT JOIN users o ON o.id = sl.owner_id
               WHERE (${conds.join(' OR ')})`;
    if (excludeId > 0) {
      sql += ' AND sl.id <> ?';
      params.push(excludeId);
    }
    sql += ' ORDER BY sl.id DESC LIMIT 10';
    return this.findMany<Record<string, unknown>>(sql, params);
  }

  async listProspects(
    actor: AuthUser,
    query: {
      q?: string;
      status?: string;
      priority?: string;
      due?: string;
      page?: number;
      perPage?: number;
    },
  ) {
    const scopeIds = await this.hierarchyService.getScopeUserIds(actor);
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(100, Math.max(1, Number(query.perPage || 25)));
    const offset = (page - 1) * perPage;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (scopeIds !== null) {
      if (scopeIds.length === 0) {
        where.push('0=1');
      } else {
        where.push(`sl.owner_id IN (${scopeIds.map(() => '?').join(',')})`);
        params.push(...scopeIds);
      }
    }

    if (query.status && query.status !== 'All') {
      where.push('sl.status = ?');
      params.push(query.status);
    }
    if (query.priority && query.priority !== 'All') {
      where.push('sl.priority = ?');
      params.push(query.priority);
    }
    if (query.q && query.q.trim()) {
      const like = `%${query.q.trim()}%`;
      where.push(
        '(sl.company_name LIKE ? OR sl.website LIKE ? OR sl.contact_name LIKE ? OR sl.contact_email LIKE ? OR sl.linkedin_url LIKE ?)',
      );
      params.push(like, like, like, like, like);
    }

    const closedSql = "(sl.status = 'Closed Won' OR sl.status = 'Closed Lost')";
    if (query.due === 'Overdue') {
      where.push(`sl.next_follow_up_at IS NOT NULL AND sl.next_follow_up_at < NOW() AND NOT ${closedSql}`);
    } else if (query.due === 'Due Today') {
      where.push(
        `sl.next_follow_up_at IS NOT NULL AND DATE(sl.next_follow_up_at) = CURDATE() AND NOT ${closedSql}`,
      );
    } else if (query.due === 'Due 7 Days') {
      where.push(
        `sl.next_follow_up_at IS NOT NULL AND sl.next_follow_up_at >= NOW() AND sl.next_follow_up_at <= DATE_ADD(NOW(), INTERVAL 7 DAY) AND NOT ${closedSql}`,
      );
    } else if (query.due === 'No Follow-up') {
      where.push(`sl.next_follow_up_at IS NULL AND NOT ${closedSql}`);
    }

    const whereSql = where.join(' AND ');
    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM sales_leads sl WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total ?? 0);

    const items = await this.findMany<Record<string, unknown>>(
      `SELECT sl.id, sl.company_name AS companyName, sl.website, sl.website_domain AS websiteDomain,
              sl.industry, sl.company_size AS companySize, sl.country,
              sl.contact_name AS contactName, sl.contact_job_title AS contactJobTitle,
              sl.contact_email AS contactEmail, sl.contact_phone AS contactPhone,
              sl.linkedin_url AS linkedinUrl, sl.lead_source AS leadSource,
              sl.status, sl.priority, sl.expected_opportunity_size AS expectedOpportunitySize,
              sl.owner_id AS ownerId, sl.sales_manager_id AS salesManagerId,
              sl.client_id AS clientId, sl.next_follow_up_at AS nextFollowUpAt,
              sl.last_activity_at AS lastActivityAt, sl.updated_at AS updatedAt, sl.created_at AS createdAt,
              o.full_name AS ownerName, o.role AS ownerRole,
              m.full_name AS managerName,
              la.comment AS lastComment, la.created_at AS lastCommentAt,
              ub.full_name AS updatedByName
       FROM sales_leads sl
       LEFT JOIN users o ON o.id = sl.owner_id
       LEFT JOIN users m ON m.id = sl.sales_manager_id
       LEFT JOIN (
         SELECT a.*
         FROM sales_lead_activities a
         INNER JOIN (
           SELECT sales_lead_id, MAX(id) AS max_id
           FROM sales_lead_activities
           GROUP BY sales_lead_id
         ) x ON x.max_id = a.id
       ) la ON la.sales_lead_id = sl.id
       LEFT JOIN users ub ON ub.id = sl.updated_by
       WHERE ${whereSql}
       ORDER BY sl.updated_at DESC, sl.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    return {
      items,
      meta: {
        page,
        perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async getProspectById(id: number, actor: AuthUser) {
    const lead = await this.findOne<Record<string, unknown>>(
      `SELECT sl.*,
              o.full_name AS ownerName, o.role AS ownerRole,
              m.full_name AS managerName,
              c.client_code AS convertedClientCode, c.name AS convertedClientName
       FROM sales_leads sl
       LEFT JOIN users o ON o.id = sl.owner_id
       LEFT JOIN users m ON m.id = sl.sales_manager_id
       LEFT JOIN clients c ON c.id = sl.client_id
       WHERE sl.id = ? LIMIT 1`,
      [id],
    );
    if (!lead) throw new NotFoundException('Prospect not found');
    await this.assertCanAccessLead(Number(lead.owner_id), actor);

    const activities = await this.findMany<Record<string, unknown>>(
      `SELECT a.id, a.sales_lead_id AS salesLeadId, a.status, a.comment,
              a.created_by AS createdBy, a.created_at AS createdAt,
              u.full_name AS createdByName
       FROM sales_lead_activities a
       LEFT JOIN users u ON u.id = a.created_by
       WHERE a.sales_lead_id = ?
       ORDER BY a.id DESC
       LIMIT 200`,
      [id],
    );

    return { prospect: lead, activities };
  }

  async createProspect(input: ProspectInput, actor: AuthUser) {
    const companyName = input.companyName.trim();
    if (!companyName) throw new BadRequestException('Company Name is required');

    const dups = await this.findDuplicates({
      companyName,
      website: input.website,
      contactEmail: input.contactEmail,
      linkedinUrl: input.linkedinUrl,
    });
    if (dups.length > 0) {
      throw new ConflictException({
        message: 'Possible duplicate prospect found. Open the existing prospect instead of creating a duplicate.',
        duplicates: dups,
      });
    }

    const status = (SALES_STATUSES as readonly string[]).includes(input.status || '')
      ? input.status!
      : 'New';
    const priority = (SALES_PRIORITIES as readonly string[]).includes(input.priority || '')
      ? input.priority!
      : 'Normal';
    const leadSource = (SALES_SOURCES as readonly string[]).includes(input.leadSource || '')
      ? input.leadSource!
      : 'Manual Outreach';

    const salesManagerId = await this.hierarchyService.resolveManagerAssignment(
      actor.id,
      input.salesManagerId,
      actor,
    );

    const websiteDomain = extractDomain(input.website);
    const emailDomain = extractDomain(input.contactEmail);
    const nextFollowUp = input.nextFollowUpAt ? input.nextFollowUpAt.replace('T', ' ').slice(0, 19) : null;

    return withTransaction(async (conn) => {
      const res = await this.execute(
        `INSERT INTO sales_leads
         (company_name, website, website_domain, industry, company_size, country,
          contact_name, contact_job_title, contact_email, contact_email_domain, contact_phone, linkedin_url,
          lead_source, status, priority, expected_opportunity_size, notes,
          owner_id, sales_manager_id, created_by, created_at, updated_by, updated_at,
          last_activity_at, next_follow_up_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), NOW(), ?)`,
        [
          companyName,
          input.website?.trim() || null,
          websiteDomain,
          input.industry?.trim() || null,
          input.companySize?.trim() || null,
          input.country?.trim() || null,
          input.contactName?.trim() || null,
          input.contactJobTitle?.trim() || null,
          input.contactEmail?.trim() || null,
          emailDomain,
          input.contactPhone?.trim() || null,
          input.linkedinUrl?.trim() || null,
          leadSource,
          status,
          priority,
          input.expectedOpportunitySize ?? null,
          input.notes?.trim() || null,
          actor.id,
          salesManagerId,
          actor.id,
          actor.id,
          nextFollowUp,
        ],
        conn,
      );

      await this.execute(
        `INSERT INTO sales_lead_activities (sales_lead_id, status, comment, created_by, created_at)
         VALUES (?, ?, 'Created prospect', ?, NOW())`,
        [res.insertId, status, actor.id],
        conn,
      );

      return { id: res.insertId };
    });
  }

  async updateProspect(id: number, input: ProspectInput, actor: AuthUser) {
    const existing = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM sales_leads WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException('Prospect not found');
    await this.assertCanAccessLead(Number(existing.owner_id), actor);

    const companyName = input.companyName.trim();
    if (!companyName) throw new BadRequestException('Company Name is required');

    const dups = await this.findDuplicates(
      {
        companyName,
        website: input.website,
        contactEmail: input.contactEmail,
        linkedinUrl: input.linkedinUrl,
      },
      id,
    );
    if (dups.length > 0) {
      throw new ConflictException({
        message: 'Possible duplicate prospect found. Resolve duplicates before saving changes.',
        duplicates: dups,
      });
    }

    const salesManagerId = await this.hierarchyService.resolveManagerAssignment(
      Number(existing.owner_id),
      input.salesManagerId,
      actor,
    );
    const websiteDomain = extractDomain(input.website);
    const emailDomain = extractDomain(input.contactEmail);
    const priority = (SALES_PRIORITIES as readonly string[]).includes(input.priority || '')
      ? input.priority!
      : String(existing.priority || 'Normal');
    const leadSource = (SALES_SOURCES as readonly string[]).includes(input.leadSource || '')
      ? input.leadSource!
      : String(existing.lead_source || 'Manual Outreach');

    await this.execute(
      `UPDATE sales_leads
       SET company_name = ?, website = ?, website_domain = ?, industry = ?, company_size = ?, country = ?,
           contact_name = ?, contact_job_title = ?, contact_email = ?, contact_email_domain = ?, contact_phone = ?, linkedin_url = ?,
           lead_source = ?, priority = ?, expected_opportunity_size = ?, notes = ?, sales_manager_id = ?,
           updated_by = ?, updated_at = NOW()
       WHERE id = ?`,
      [
        companyName,
        input.website?.trim() || null,
        websiteDomain,
        input.industry?.trim() || null,
        input.companySize?.trim() || null,
        input.country?.trim() || null,
        input.contactName?.trim() || null,
        input.contactJobTitle?.trim() || null,
        input.contactEmail?.trim() || null,
        emailDomain,
        input.contactPhone?.trim() || null,
        input.linkedinUrl?.trim() || null,
        leadSource,
        priority,
        input.expectedOpportunitySize ?? null,
        input.notes?.trim() || null,
        salesManagerId,
        actor.id,
        id,
      ],
    );

    return { updated: true };
  }

  async addActivity(
    id: number,
    payload: { status: string; comment: string; nextFollowUpAt?: string | null },
    actor: AuthUser,
  ) {
    const existing = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM sales_leads WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException('Prospect not found');
    await this.assertCanAccessLead(Number(existing.owner_id), actor);

    const status = (SALES_STATUSES as readonly string[]).includes(payload.status)
      ? payload.status
      : String(existing.status || 'New');
    const nextFollowUp = payload.nextFollowUpAt
      ? payload.nextFollowUpAt.replace('T', ' ').slice(0, 19)
      : null;

    return withTransaction(async (conn) => {
      await this.execute(
        `INSERT INTO sales_lead_activities (sales_lead_id, status, comment, created_by, created_at)
         VALUES (?, ?, ?, ?, NOW())`,
        [id, status, payload.comment.trim(), actor.id],
        conn,
      );

      await this.execute(
        `UPDATE sales_leads
         SET status = ?, next_follow_up_at = ?, last_activity_at = NOW(), updated_by = ?, updated_at = NOW()
         WHERE id = ?`,
        [status, nextFollowUp, actor.id, id],
        conn,
      );

      return { id, status, nextFollowUpAt: nextFollowUp };
    });
  }

  async deleteProspect(id: number, actor: AuthUser) {
    const existing = await this.findOne<Record<string, unknown>>(
      'SELECT id, owner_id, client_id FROM sales_leads WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException('Prospect not found');
    await this.assertCanAccessLead(Number(existing.owner_id), actor);
    if (existing.client_id) {
      throw new BadRequestException('Cannot delete a prospect that has already been converted to a client');
    }

    return withTransaction(async (conn) => {
      await this.execute('DELETE FROM sales_lead_activities WHERE sales_lead_id = ?', [id], conn);
      await this.execute('DELETE FROM sales_leads WHERE id = ?', [id], conn);
      return { deleted: true };
    });
  }

  async listAccounts(actor: AuthUser) {
    const scopeIds = await this.hierarchyService.getScopeUserIds(actor);
    const where =
      scopeIds === null
        ? '1=1'
        : scopeIds.length > 0
          ? `sco.owner_id IN (${scopeIds.map(() => '?').join(',')})`
          : '0=1';
    const params = scopeIds === null ? [] : scopeIds;

    return this.findMany<Record<string, unknown>>(
      `SELECT c.id, c.client_code AS clientCode, c.name, c.website, c.industry, c.country,
              c.created_at AS createdAt,
              sco.owner_id AS ownerId, o.full_name AS ownerName,
              sco.manager_id AS managerId, m.full_name AS managerName,
              sco.source_sales_lead_id AS sourceSalesLeadId
       FROM clients c
       LEFT JOIN sales_client_ownership sco ON sco.client_id = c.id
       LEFT JOIN users o ON o.id = sco.owner_id
       LEFT JOIN users m ON m.id = sco.manager_id
       WHERE ${where}
       ORDER BY c.id DESC`,
      params,
    );
  }
}
