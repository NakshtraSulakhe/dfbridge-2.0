import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import {
  DynamicTableService,
  assertSafeIdentifier,
} from '../forms/dynamic-table.service';
import { extractDomain } from '../sales/sales.constants';

export interface DuplicateSearchDto {
  first_name?: string;
  last_name?: string;
  email?: string;
  company_name?: string;
  search?: string;
  campaign_id?: number;
  all_data?: boolean;
  limit?: number;
}

export interface DuplicateQueueQueryDto {
  qaStatus?: string;
  campaignId?: number;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface SuppressionListQueryDto {
  clientId?: number;
  campaignId?: number;
  search?: string;
  days?: number;
  page?: number;
  perPage?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface ResolveDuplicateDto {
  qa_status: string;
  qa_comment: string;
}

const PRIVILEGED_REVIEW_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'qa',
  'qa_agent',
  'qa_manager',
  'qa_director',
]);

const PRIVILEGED_SEARCH_ROLES = new Set([
  ...PRIVILEGED_REVIEW_ROLES,
  'sales_director',
  'sales_manager',
]);

const ALLOWED_RESOLUTION_STATUSES = new Set([
  'Pending',
  'TBD',
  'In Progress',
  'Qualified',
  'Disqualified',
  'Rework Needed',
  'Reopened',
  'Rectified',
  'Duplicate/Supp',
]);

const QUEUE_SORT_MAP: Record<string, string> = {
  created_at: 'COALESCE(l.created_at_utc, l.created_at)',
  first_name: 'l.first_name',
  company_name: 'l.company_name',
  campaign_name: 'c.name',
  qa_status: 'l.qa_status',
  lead_id: 'l.lead_id',
};

const SUPP_SORT_MAP: Record<string, string> = {
  delivered_at: 'COALESCE(l.qa_updated_at, l.updated_at_utc, l.created_at_utc, l.created_at)',
  company_domain: 'l.company_domain',
  company_name: 'l.company_name',
  campaign_name: 'c.name',
};

@Injectable()
export class LeadsDuplicatesService extends BaseRepository {
  constructor(private readonly dynamicTableService: DynamicTableService) {
    super();
  }

  private async getAccessibleCampaignIdsForUser(user: AuthUser): Promise<number[] | null> {
    if (PRIVILEGED_SEARCH_ROLES.has(user.role)) {
      if (
        user.role === 'qa' ||
        user.role === 'qa_agent' ||
        user.role === 'qa_manager'
      ) {
        const qaRows = await this.findMany<{ campaign_id: number }>(
          `SELECT campaign_id FROM qa_campaign_assignments WHERE user_id = ?
           UNION
           SELECT tc.campaign_id FROM team_campaigns tc
           INNER JOIN team_members tm ON tm.team_id = tc.team_id
           WHERE tm.user_id = ?`,
          [user.id, user.id],
        ).catch(() => [] as Array<{ campaign_id: number }>);
        if (qaRows.length > 0) {
          return qaRows.map((r) => Number(r.campaign_id));
        }
      }
      return null;
    }

    const rows = await this.findMany<{ campaign_id: number }>(
      `SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?
       UNION
       SELECT campaign_id FROM operations_campaign_assignments WHERE user_id = ?
       UNION
       SELECT tc.campaign_id FROM team_campaigns tc
       INNER JOIN team_members tm ON tm.team_id = tc.team_id
       WHERE tm.user_id = ?`,
      [user.id, user.id, user.id],
    ).catch(() => [] as Array<{ campaign_id: number }>);

    return rows.map((r) => Number(r.campaign_id));
  }

  /**
   * Legacy port of check_duplicates.php + findDuplicateLeads()
   * with strict role, client, vendor, and agent scoping.
   */
  async searchDuplicates(user: AuthUser, dto: DuplicateSearchDto) {
    const firstName = (dto.first_name || '').trim();
    const lastName = (dto.last_name || '').trim();
    const email = (dto.email || '').trim();
    const companyName = (dto.company_name || '').trim();
    const search = (dto.search || '').trim();

    if (!firstName && !lastName && !email && !companyName && !search) {
      throw new BadRequestException('Provide at least one field to check');
    }

    const limit = Math.min(100, Math.max(1, Number(dto.limit || 20)));
    const isPrivileged = PRIVILEGED_SEARCH_ROLES.has(user.role);
    const campaignId = dto.all_data && isPrivileged ? 0 : Number(dto.campaign_id || 0);

    const orClauses: string[] = [];
    const params: unknown[] = [];

    if (search) {
      const q = `%${search}%`;
      orClauses.push(
        '(l.email LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.company_name LIKE ? OR l.lead_id LIKE ?)',
      );
      params.push(q, q, q, q, q);
    }

    if (email) {
      orClauses.push('LOWER(TRIM(l.email)) = ?');
      params.push(email.toLowerCase());
      const emailDomain = extractDomain(email);
      if (emailDomain) {
        orClauses.push("LOWER(SUBSTRING_INDEX(l.email, '@', -1)) = ?");
        params.push(emailDomain.toLowerCase());
      }
    }

    const nameParts: string[] = [];
    if (firstName) {
      nameParts.push('l.first_name LIKE ?');
      params.push(`%${firstName}%`);
    }
    if (lastName) {
      nameParts.push('l.last_name LIKE ?');
      params.push(`%${lastName}%`);
    }
    if (nameParts.length > 0) {
      orClauses.push(`(${nameParts.join(' AND ')})`);
    }

    if (companyName) {
      orClauses.push('l.company_name LIKE ?');
      params.push(`%${companyName}%`);
    }

    const where: string[] = [`(${orClauses.join(' OR ')})`];
    const scopeParams: unknown[] = [];

    // Client scope when campaign_id > 0 (legacy findDuplicateLeads behavior)
    if (campaignId > 0) {
      const campRow = await this.findOne<{ client_id: number | null }>(
        'SELECT client_id FROM campaign_details WHERE campaign_id = ? LIMIT 1',
        [campaignId],
      );
      if (campRow?.client_id) {
        where.unshift('cd.client_id = ?');
        scopeParams.push(campRow.client_id);
      } else {
        where.unshift('l.campaign_id = ?');
        scopeParams.push(campaignId);
      }
    }

    // Strict role/vendor/client/agent isolation
    if (user.role === 'vendor_admin' || user.role === 'vendor_user') {
      const vendorId = Number(user.vendorId || 0);
      if (vendorId <= 0) return { count: 0, matches: [] };
      where.unshift('l.vendor_id = ?');
      scopeParams.unshift(vendorId);
      if (user.role === 'vendor_user') {
        where.unshift('l.agent_id = ?');
        scopeParams.unshift(user.id);
      }
    } else if (user.role === 'client_admin' || user.role === 'client_sdr') {
      const clientId = Number(user.clientId || 0);
      if (clientId <= 0) return { count: 0, matches: [] };
      where.unshift("cd.client_id = ? AND l.client_delivery_status <> 'Pending'");
      scopeParams.unshift(clientId);
    } else if (user.role === 'agent' || user.role === 'operations_agent') {
      // Agents see full details only for own leads or accessible campaigns
      const allowedCampaigns = await this.getAccessibleCampaignIdsForUser(user);
      if (allowedCampaigns && allowedCampaigns.length > 0) {
        where.unshift(
          `(l.agent_id = ? OR l.campaign_id IN (${allowedCampaigns.map(() => '?').join(',')}))`,
        );
        scopeParams.unshift(user.id, ...allowedCampaigns);
      } else {
        where.unshift('l.agent_id = ?');
        scopeParams.unshift(user.id);
      }
    }

    const rows = await this.findMany<{
      id: number;
      lead_id: string;
      campaign_id: number;
      agent_id: number | null;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      company_name: string | null;
      company_domain: string | null;
      qa_status: string | null;
      client_delivery_status: string | null;
      campaign_code: string | null;
      campaign_name: string | null;
      created_at_utc: string | null;
      created_at: string | null;
    }>(
      `SELECT l.id, l.lead_id, l.campaign_id, l.agent_id,
              l.first_name, l.last_name, l.email, l.company_name, l.company_domain,
              l.qa_status, l.client_delivery_status,
              cd.code AS campaign_code, COALESCE(c.name, l.campaign_name) AS campaign_name,
              l.created_at_utc, l.created_at
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${where.join(' AND ')}
       ORDER BY COALESCE(l.created_at_utc, l.created_at) DESC, l.id DESC
       LIMIT ?`,
      [...scopeParams, ...params, limit],
    );

    const matches = rows.map((r) => {
      const canSeeFull =
        isPrivileged ||
        Number(r.agent_id || 0) === user.id ||
        user.role === 'vendor_admin' ||
        user.role === 'client_admin' ||
        user.role === 'client_sdr';

      return {
        id: r.id,
        lead_id: r.lead_id,
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name || 'N/A',
        campaign_code: r.campaign_code || null,
        first_name: canSeeFull ? r.first_name || '' : '***',
        last_name: canSeeFull ? r.last_name || '' : '***',
        email: canSeeFull ? r.email || '' : 'Protected',
        company_name: r.company_name || '',
        company_domain: r.company_domain || '',
        qa_status: r.qa_status || 'Pending',
        client_delivery_status: r.client_delivery_status || 'Pending',
        created_at: r.created_at_utc || r.created_at,
        can_open_detail: canSeeFull,
      };
    });

    return {
      count: matches.length,
      matches,
    };
  }

  /**
   * Lists leads flagged as Duplicate or Duplicate/Supp (or filtered QA status)
   * with strict role/vendor/client/agent isolation.
   */
  async listDuplicateQueue(user: AuthUser, query: DuplicateQueueQueryDto) {
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(200, Math.max(5, Number(query.perPage || 20)));
    const offset = (page - 1) * perPage;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (user.role === 'vendor_admin' || user.role === 'vendor_user') {
      const vendorId = Number(user.vendorId || 0);
      if (vendorId <= 0) {
        return {
          items: [],
          total: 0,
          page,
          perPage,
          totalPages: 1,
          summary: { duplicate_count: 0, duplicate_supp_count: 0, total_flagged: 0 },
          can_resolve: false,
        };
      }
      where.push('l.vendor_id = ?');
      params.push(vendorId);
      if (user.role === 'vendor_user') {
        where.push('l.agent_id = ?');
        params.push(user.id);
      }
    } else if (user.role === 'client_admin' || user.role === 'client_sdr') {
      const clientId = Number(user.clientId || 0);
      if (clientId <= 0) {
        return {
          items: [],
          total: 0,
          page,
          perPage,
          totalPages: 1,
          summary: { duplicate_count: 0, duplicate_supp_count: 0, total_flagged: 0 },
          can_resolve: false,
        };
      }
      where.push("cd.client_id = ? AND l.client_delivery_status <> 'Pending'");
      params.push(clientId);
    } else if (user.role === 'agent' || user.role === 'operations_agent') {
      where.push('l.agent_id = ?');
      params.push(user.id);
    } else if (!PRIVILEGED_REVIEW_ROLES.has(user.role)) {
      throw new ForbiddenException('You do not have permission to view the duplicate queue');
    }

    const baseScopeSql = where.join(' AND ');
    const baseScopeParams = [...params];

    // Status filter (defaults to Duplicate/Supp per leads.qa_status ENUM)
    if (query.qaStatus && query.qaStatus.trim()) {
      where.push('l.qa_status = ?');
      params.push(query.qaStatus.trim());
    } else {
      where.push("l.qa_status = 'Duplicate/Supp'");
    }

    if (query.campaignId && query.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(query.campaignId);
    }

    const createdExpr = 'COALESCE(l.created_at_utc, l.created_at)';
    if (query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom.trim())) {
      where.push(`${createdExpr} >= ?`);
      params.push(`${query.dateFrom.trim()} 00:00:00`);
    }
    if (query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo.trim())) {
      where.push(`${createdExpr} <= ?`);
      params.push(`${query.dateTo.trim()} 23:59:59`);
    }

    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim()}%`;
      where.push(
        '(l.lead_id LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company_name LIKE ? OR l.company_domain LIKE ?)',
      );
      params.push(q, q, q, q, q, q);
    }

    const whereSql = where.join(' AND ');
    const sortCol = QUEUE_SORT_MAP[query.sortBy || 'created_at'] || QUEUE_SORT_MAP.created_at;
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    const summaryRow = await this.findOne<{
      duplicate_count: number;
      duplicate_supp_count: number;
    }>(
      `SELECT
         SUM(CASE WHEN l.qa_status = 'Duplicate/Supp' THEN 1 ELSE 0 END) AS duplicate_count,
         SUM(CASE WHEN l.qa_status = 'Duplicate/Supp' THEN 1 ELSE 0 END) AS duplicate_supp_count
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE ${baseScopeSql}`,
      baseScopeParams,
    );

    const rows = await this.findMany<{
      id: number;
      lead_id: string;
      campaign_id: number;
      campaign_name: string | null;
      campaign_code: string | null;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      company_name: string | null;
      company_domain: string | null;
      agent_name: string | null;
      qa_status: string | null;
      qa_comment: string | null;
      client_delivery_status: string | null;
      created_at_utc: string | null;
      created_at: string | null;
    }>(
      `SELECT l.id, l.lead_id, l.campaign_id,
              COALESCE(c.name, l.campaign_name) AS campaign_name,
              cd.code AS campaign_code,
              l.first_name, l.last_name, l.email, l.company_name, l.company_domain,
              l.agent_name, l.qa_status, l.qa_comment, l.client_delivery_status,
              l.created_at_utc, l.created_at
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    const dupCount = Number(summaryRow?.duplicate_count || 0);
    const suppCount = Number(summaryRow?.duplicate_supp_count || 0);

    return {
      items: rows.map((r) => ({
        id: r.id,
        lead_id: r.lead_id,
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name || 'N/A',
        campaign_code: r.campaign_code || null,
        first_name: r.first_name || '',
        last_name: r.last_name || '',
        email: r.email || '',
        company_name: r.company_name || '',
        company_domain: r.company_domain || '',
        agent_name: r.agent_name || '',
        qa_status: r.qa_status || 'Pending',
        qa_comment: r.qa_comment || '',
        client_delivery_status: r.client_delivery_status || 'Pending',
        created_at: r.created_at_utc || r.created_at,
      })),
      total,
      page,
      perPage,
      totalPages,
      summary: {
        duplicate_count: dupCount,
        duplicate_supp_count: suppCount,
        total_flagged: dupCount + suppCount,
      },
      can_resolve: PRIVILEGED_REVIEW_ROLES.has(user.role),
    };
  }

  /**
   * Authorized review & override of Duplicate / Duplicate/Supp leads.
   */
  async resolveDuplicateLead(leadId: number, user: AuthUser, dto: ResolveDuplicateDto) {
    if (!PRIVILEGED_REVIEW_ROLES.has(user.role)) {
      throw new ForbiddenException('Only QA and operations/admin reviewers can resolve duplicate decisions');
    }

    const nextStatus = (dto.qa_status || '').trim();
    const reason = (dto.qa_comment || '').trim();
    if (!ALLOWED_RESOLUTION_STATUSES.has(nextStatus)) {
      throw new BadRequestException(`Invalid target QA status "${nextStatus}"`);
    }
    if (!reason) {
      throw new BadRequestException('A resolution reason / QA comment is required');
    }

    const lead = await this.findOne<{
      id: number;
      lead_id: string;
      campaign_id: number;
      qa_status: string | null;
      qa_client_comment: string | null;
      client_delivery_status: string | null;
    }>(
      `SELECT id, lead_id, campaign_id, qa_status, qa_client_comment, client_delivery_status
       FROM leads WHERE id = ? LIMIT 1`,
      [leadId],
    );
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const prevStatus = (lead.qa_status || 'Pending').trim() || 'Pending';
    const tableName = await this.dynamicTableService.resolveTableName(lead.campaign_id);

    await withTransaction(async (conn) => {
      await this.execute(
        `UPDATE leads
         SET qa_status = ?, qa_comment = ?, qa_reviewed_by = ?, qa_updated_at = UTC_TIMESTAMP(),
             updated_by = ?, updated_at_utc = UTC_TIMESTAMP(), updated_at_source = 'duplicate_resolution_v2'
         WHERE id = ?`,
        [nextStatus, reason, user.id, user.id, lead.id],
        conn,
      );

      if (tableName) {
        const safeTable = assertSafeIdentifier(tableName, 'table');
        const dynCols = await this.findMany<{ col: string }>(
          `SELECT COLUMN_NAME AS col FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
          [safeTable],
          conn,
        );
        const cols = new Set(dynCols.map((c) => c.col.toLowerCase()));
        if (cols.size > 0) {
          const sets: string[] = [];
          const params: unknown[] = [];
          if (cols.has('qa_status')) {
            sets.push('qa_status = ?');
            params.push(nextStatus);
          }
          if (cols.has('qa_reviewed_by')) {
            sets.push('qa_reviewed_by = ?');
            params.push(user.id);
          }
          if (cols.has('qa_reviewed_at')) {
            sets.push('qa_reviewed_at = UTC_TIMESTAMP()');
          }
          if (cols.has('updated_by')) {
            sets.push('updated_by = ?');
            params.push(user.id);
          }
          if (cols.has('updated_at')) {
            sets.push('updated_at = UTC_TIMESTAMP()');
          }
          if (sets.length > 0) {
            await this.execute(
              `UPDATE \`${safeTable}\` SET ${sets.join(', ')} WHERE id = ? OR lead_code = ?`,
              [...params, lead.id, lead.lead_id],
              conn,
            );
          }
        }
      }

      await this.execute(
        `INSERT INTO qa_audit_logs
         (lead_id, prev_status, campaign_id, qa_status, qa_comment, qa_client_comment, client_delivery_status, qa_reviewed_by, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [
          lead.id,
          prevStatus,
          lead.campaign_id,
          nextStatus,
          reason,
          lead.qa_client_comment || null,
          lead.client_delivery_status || 'Pending',
          user.id,
        ],
        conn,
      ).catch(() => undefined);

      await this.execute(
        `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
         VALUES (?, ?, 'duplicate_resolution', ?, UTC_TIMESTAMP())`,
        [
          lead.id,
          user.id,
          JSON.stringify({
            prev_status: prevStatus,
            next_status: nextStatus,
            reason,
          }),
        ],
        conn,
      );
    });

    return {
      id: lead.id,
      lead_id: lead.lead_id,
      prev_status: prevStatus,
      qa_status: nextStatus,
      qa_comment: reason,
    };
  }

  /**
   * 90-Day Client Delivered Domain Suppression view + campaign suppression files.
   */
  async listSuppressionEntries(user: AuthUser, query: SuppressionListQueryDto) {
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(200, Math.max(5, Number(query.perPage || 20)));
    const offset = (page - 1) * perPage;
    const days = Math.min(365, Math.max(1, Number(query.days || 90)));

    if (user.role === 'vendor_admin' || user.role === 'vendor_user') {
      throw new ForbiddenException('Vendor users cannot browse global client suppression lists');
    }

    const where: string[] = [
      "l.client_delivery_status = 'Delivered'",
      "l.company_domain IS NOT NULL AND TRIM(l.company_domain) <> ''",
      'COALESCE(l.qa_updated_at, l.updated_at_utc, l.created_at_utc, l.created_at) >= (UTC_TIMESTAMP() - INTERVAL ? DAY)',
    ];
    const params: unknown[] = [days];

    if (user.role === 'client_admin' || user.role === 'client_sdr') {
      const cid = Number(user.clientId || 0);
      if (cid <= 0) {
        return { items: [], total: 0, page, perPage, totalPages: 1, days, campaign_files: [] };
      }
      where.push('cd.client_id = ?');
      params.push(cid);
    } else if (!PRIVILEGED_SEARCH_ROLES.has(user.role)) {
      throw new ForbiddenException('Insufficient permissions to view suppression lists');
    } else if (query.clientId && query.clientId > 0) {
      where.push('cd.client_id = ?');
      params.push(query.clientId);
    }

    if (query.campaignId && query.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(query.campaignId);
    }

    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim()}%`;
      where.push('(l.company_domain LIKE ? OR l.company_name LIKE ? OR l.lead_id LIKE ?)');
      params.push(q, q, q);
    }

    const whereSql = where.join(' AND ');
    const sortCol = SUPP_SORT_MAP[query.sortBy || 'delivered_at'] || SUPP_SORT_MAP.delivered_at;
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       INNER JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    const hideClientName = !PRIVILEGED_SEARCH_ROLES.has(user.role) &&
      user.role !== 'client_admin' &&
      user.role !== 'client_sdr';

    const rows = await this.findMany<{
      id: number;
      lead_id: string;
      company_domain: string;
      company_name: string | null;
      campaign_id: number;
      campaign_name: string | null;
      campaign_code: string | null;
      client_id: number | null;
      client_code: string | null;
      client_name: string | null;
      delivered_at: string | null;
    }>(
      `SELECT l.id, l.lead_id, LOWER(TRIM(l.company_domain)) AS company_domain,
              l.company_name, l.campaign_id,
              COALESCE(c.name, l.campaign_name) AS campaign_name,
              cd.code AS campaign_code,
              cd.client_id, cl.client_code, cl.name AS client_name,
              COALESCE(l.qa_updated_at, l.updated_at_utc, l.created_at_utc, l.created_at) AS delivered_at
       FROM leads l
       INNER JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    const campaignFiles = await this.findMany<{
      campaign_id: number;
      campaign_name: string;
      campaign_code: string | null;
      has_suppression_file: number;
    }>(
      `SELECT c.id AS campaign_id, c.name AS campaign_name, cd.code AS campaign_code,
              1 AS has_suppression_file
       FROM campaign_details cd
       INNER JOIN campaigns c ON c.id = cd.campaign_id
       WHERE cd.suppression_path IS NOT NULL AND TRIM(cd.suppression_path) <> ''
       ORDER BY c.name ASC
       LIMIT 50`,
      [],
    );

    return {
      items: rows.map((r) => ({
        id: r.id,
        lead_id: r.lead_id,
        company_domain: r.company_domain,
        company_name: r.company_name || '',
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name || 'N/A',
        campaign_code: r.campaign_code || null,
        client_id: r.client_id,
        client_code: r.client_code || null,
        client_name: hideClientName ? null : r.client_name || null,
        delivered_at: r.delivered_at,
      })),
      total,
      page,
      perPage,
      totalPages,
      days,
      campaign_files: campaignFiles,
    };
  }

  /**
   * Check whether a domain/email/website is suppressed for a campaign (non-PII response).
   */
  async checkDomainSuppression(
    user: AuthUser,
    campaignId: number,
    rawDomainOrEmail: string,
    days = 90,
  ) {
    const domain = extractDomain(rawDomainOrEmail) || rawDomainOrEmail.trim().toLowerCase();
    if (!domain) {
      throw new BadRequestException('Valid domain, website, or email is required');
    }
    const windowDays = Math.min(365, Math.max(1, Number(days || 90)));

    const camp = await this.findOne<{ client_id: number | null }>(
      'SELECT client_id FROM campaign_details WHERE campaign_id = ? LIMIT 1',
      [campaignId],
    );
    if (!camp) {
      throw new NotFoundException(`Campaign ${campaignId} not found`);
    }
    if (
      (user.role === 'client_admin' || user.role === 'client_sdr') &&
      Number(user.clientId || 0) !== Number(camp.client_id || 0)
    ) {
      throw new ForbiddenException('Access denied for this campaign');
    }

    if (!camp.client_id) {
      return { suppressed: false, domain, client_id: null, days: windowDays };
    }

    const hit = await this.findOne<{ id: number }>(
      `SELECT l.id
       FROM leads l
       INNER JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE cd.client_id = ?
         AND l.client_delivery_status = 'Delivered'
         AND LOWER(TRIM(l.company_domain)) = ?
         AND COALESCE(l.qa_updated_at, l.updated_at_utc, l.created_at_utc, l.created_at) >= (UTC_TIMESTAMP() - INTERVAL ? DAY)
       LIMIT 1`,
      [camp.client_id, domain.toLowerCase(), windowDays],
    );

    return {
      suppressed: Boolean(hit),
      domain: domain.toLowerCase(),
      client_id: camp.client_id,
      days: windowDays,
      reason: hit
        ? `Domain "${domain.toLowerCase()}" was delivered to this client within the last ${windowDays} days`
        : null,
    };
  }
}
