import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, getPool, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { assertSafeIdentifier } from '../forms/dynamic-table.service';

export interface QaQueueQueryDto {
  campaignId?: number;
  qaStatus?: string;
  clientDeliveryStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  perPage?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

const QA_GLOBAL_ROLES = new Set(['admin', 'qa_director', 'qa_manager']);
const QA_ALLOWED_ROLES = new Set(['admin', 'qa_director', 'qa_manager', 'qa_agent', 'qa']);

const QA_SORT_MAP: Record<string, string> = {
  created_at: 'COALESCE(l.created_at_utc, l.created_at)',
  qa_updated_at: 'l.qa_updated_at',
  campaign_name: 'c.name',
  qa_status: 'l.qa_status',
  lead_id: 'l.lead_id',
  company_name: 'l.company_name',
};

@Injectable()
export class QaService extends BaseRepository {
  private qual(schemaOverride: string | undefined, table: string): string {
    assertSafeIdentifier(table, 'table');
    if (!schemaOverride) return `\`${table}\``;
    assertSafeIdentifier(schemaOverride, 'table');
    return `\`${schemaOverride}\`.\`${table}\``;
  }

  private assertQaAccess(user: AuthUser): string {
    if (user.clientId || user.vendorId) {
      throw new ForbiddenException('External client/vendor accounts cannot access QA');
    }
    const role = normalizeRole(user.role);
    if (!QA_ALLOWED_ROLES.has(role) && !user.permissions.includes('qa.access') && !user.permissions.includes('*')) {
      throw new ForbiddenException('QA access required');
    }
    return role;
  }

  /**
   * Mirrors legacy getQaVisibleCampaignIdsForUser():
   * - admin, qa_director, qa_manager -> null (all campaigns)
   * - qa_agent / qa -> DISTINCT campaign_id from qa_campaign_assignments
   */
  async getVisibleCampaignIds(
    user: AuthUser,
    schemaOverride?: string,
  ): Promise<number[] | null> {
    const role = this.assertQaAccess(user);
    if (QA_GLOBAL_ROLES.has(role)) return null;
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);
    const [rows] = await pool.query<Array<{ campaign_id: number } & any>>(
      `SELECT DISTINCT campaign_id FROM ${q('qa_campaign_assignments')} WHERE user_id = ?`,
      [user.id],
    );
    return rows.map((r) => Number(r.campaign_id)).filter((n) => n > 0);
  }

  async getDashboard(
    user: AuthUser,
    filters: { campaignId?: number; dateFrom?: string; dateTo?: string },
    schemaOverride?: string,
  ) {
    const visibleIds = await this.getVisibleCampaignIds(user, schemaOverride);
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);

    if (visibleIds !== null && visibleIds.length === 0) {
      return {
        scope: 'assigned',
        metrics: {
          totalLeads: 0,
          pendingAudit: 0,
          inProgress: 0,
          qualified: 0,
          disqualified: 0,
          reworkNeeded: 0,
          delivered: 0,
        },
        campaignBreakdown: [],
      };
    }

    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (visibleIds !== null) {
      if (filters.campaignId && !visibleIds.includes(Number(filters.campaignId))) {
        throw new ForbiddenException('You are not assigned to this campaign');
      }
      where.push(`l.campaign_id IN (${visibleIds.map(() => '?').join(',')})`);
      params.push(...visibleIds);
    } else if (filters.campaignId && filters.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(Number(filters.campaignId));
    }

    const createdExpr = 'COALESCE(l.created_at_utc, l.created_at)';
    if (filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom.trim())) {
      where.push(`${createdExpr} >= ?`);
      params.push(`${filters.dateFrom.trim()} 00:00:00`);
    }
    if (filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo.trim())) {
      where.push(`${createdExpr} <= ?`);
      params.push(`${filters.dateTo.trim()} 23:59:59`);
    }

    const whereSql = where.join(' AND ');
    const [aggRows] = await pool.query<Array<Record<string, unknown> & any>>(
      `SELECT
         COUNT(*) AS totalLeads,
         SUM(CASE WHEN l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status,'')) = '' OR l.qa_status IN ('Pending','Pending QA','In Progress','Reopened','Rectified','Rework Needed') THEN 1 ELSE 0 END) AS pendingAudit,
         SUM(CASE WHEN l.qa_status = 'In Progress' THEN 1 ELSE 0 END) AS inProgress,
         SUM(CASE WHEN l.qa_status = 'Qualified' THEN 1 ELSE 0 END) AS qualified,
         SUM(CASE WHEN l.qa_status = 'Disqualified' THEN 1 ELSE 0 END) AS disqualified,
         SUM(CASE WHEN l.qa_status = 'Rework Needed' THEN 1 ELSE 0 END) AS reworkNeeded,
         SUM(CASE WHEN l.client_delivery_status = 'Delivered' THEN 1 ELSE 0 END) AS delivered
       FROM ${q('leads')} l
       WHERE ${whereSql}`,
      params,
    );

    const [campRows] = await pool.query<Array<Record<string, unknown> & any>>(
      `SELECT
         c.id AS campaign_id,
         c.name AS campaign_name,
         COUNT(l.id) AS total_leads,
         SUM(CASE WHEN l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status,'')) = '' OR l.qa_status IN ('Pending','Pending QA','In Progress','Reopened','Rectified','Rework Needed') THEN 1 ELSE 0 END) AS pending_audit,
         SUM(CASE WHEN l.qa_status = 'Qualified' THEN 1 ELSE 0 END) AS qualified
       FROM ${q('leads')} l
       INNER JOIN ${q('campaigns')} c ON c.id = l.campaign_id
       WHERE ${whereSql}
       GROUP BY c.id, c.name
       ORDER BY pending_audit DESC, total_leads DESC
       LIMIT 20`,
      params,
    );

    const m = aggRows[0] || {};
    return {
      scope: visibleIds === null ? 'global' : 'assigned',
      metrics: {
        totalLeads: Number(m.totalLeads ?? 0),
        pendingAudit: Number(m.pendingAudit ?? 0),
        inProgress: Number(m.inProgress ?? 0),
        qualified: Number(m.qualified ?? 0),
        disqualified: Number(m.disqualified ?? 0),
        reworkNeeded: Number(m.reworkNeeded ?? 0),
        delivered: Number(m.delivered ?? 0),
      },
      campaignBreakdown: campRows.map((r) => ({
        campaign_id: Number(r.campaign_id),
        campaign_name: String(r.campaign_name || ''),
        total_leads: Number(r.total_leads ?? 0),
        pending_audit: Number(r.pending_audit ?? 0),
        qualified: Number(r.qualified ?? 0),
      })),
    };
  }

  async getPendingQueue(
    user: AuthUser,
    query: QaQueueQueryDto,
    schemaOverride?: string,
  ) {
    const visibleIds = await this.getVisibleCampaignIds(user, schemaOverride);
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(200, Math.max(5, Number(query.perPage || 25)));
    const offset = (page - 1) * perPage;

    if (visibleIds !== null && visibleIds.length === 0) {
      return { items: [], total: 0, page, perPage, totalPages: 1, campaigns: [] };
    }

    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (visibleIds !== null) {
      if (query.campaignId && !visibleIds.includes(Number(query.campaignId))) {
        throw new ForbiddenException('You are not assigned to this campaign');
      }
      where.push(`l.campaign_id IN (${visibleIds.map(() => '?').join(',')})`);
      params.push(...visibleIds);
    } else if (query.campaignId && query.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(Number(query.campaignId));
    }

    const qaStatus = (query.qaStatus || 'PendingQueue').trim();
    if (qaStatus === 'PendingQueue') {
      where.push(
        "(l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status,'')) = '' OR l.qa_status IN ('Pending','Pending QA','In Progress','Reopened','Rectified','Rework Needed'))",
      );
    } else if (qaStatus && qaStatus !== 'All') {
      where.push('l.qa_status = ?');
      params.push(qaStatus);
    }

    if (query.clientDeliveryStatus && query.clientDeliveryStatus.trim()) {
      where.push('l.client_delivery_status = ?');
      params.push(query.clientDeliveryStatus.trim());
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
      const like = `%${query.search.trim()}%`;
      where.push(
        '(l.lead_id LIKE ? OR l.email LIKE ? OR l.company_name LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ?)',
      );
      params.push(like, like, like, like, like);
    }

    const whereSql = where.join(' AND ');
    const sortCol = QA_SORT_MAP[query.sortBy || 'created_at'] || QA_SORT_MAP.created_at;
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const [countRows] = await pool.query<Array<{ total: number } & any>>(
      `SELECT COUNT(*) AS total
       FROM ${q('leads')} l
       LEFT JOIN ${q('campaigns')} c ON c.id = l.campaign_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    const [rows] = await pool.query<Array<Record<string, unknown> & any>>(
      `SELECT l.id, l.lead_id, l.campaign_id, c.name AS campaign_name,
              l.first_name, l.last_name, l.email, l.company_name,
              l.agent_name, COALESCE(NULLIF(TRIM(l.qa_status), ''), 'Pending') AS qa_status,
              l.client_delivery_status, l.recording_path,
              COALESCE(l.created_at_utc, l.created_at) AS created_at
       FROM ${q('leads')} l
       LEFT JOIN ${q('campaigns')} c ON c.id = l.campaign_id
       WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    const [campaigns] = await pool.query<Array<{ id: number; name: string } & any>>(
      visibleIds !== null
        ? `SELECT id, name FROM ${q('campaigns')} WHERE id IN (${visibleIds.map(() => '?').join(',')}) ORDER BY name ASC`
        : `SELECT id, name FROM ${q('campaigns')} ORDER BY name ASC`,
      visibleIds !== null ? visibleIds : [],
    );

    return { items: rows, total, page, perPage, totalPages, campaigns };
  }

  async listAssignments(user: AuthUser, schemaOverride?: string) {
    const role = this.assertQaAccess(user);
    if (!QA_GLOBAL_ROLES.has(role)) {
      throw new ForbiddenException('Only admin, qa_director, or qa_manager can manage QA assignments');
    }
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);

    const [assignments] = await pool.query<Array<Record<string, unknown> & any>>(
      `SELECT a.id, a.campaign_id, c.name AS campaign_name, a.user_id, u.full_name AS user_name,
              u.role AS user_role, a.assigned_by, a.assigned_at
       FROM ${q('qa_campaign_assignments')} a
       LEFT JOIN ${q('campaigns')} c ON c.id = a.campaign_id
       LEFT JOIN ${q('users')} u ON u.id = a.user_id
       ORDER BY a.id DESC`,
    );

    const [campaigns] = await pool.query<Array<{ id: number; name: string } & any>>(
      `SELECT id, name FROM ${q('campaigns')} ORDER BY name ASC`,
    );

    const assignableRoles =
      role === 'admin'
        ? ['qa_director', 'qa_manager', 'qa_agent', 'qa']
        : role === 'qa_director'
          ? ['qa_manager', 'qa_agent', 'qa']
          : ['qa_agent', 'qa'];

    const [qaUsers] = await pool.query<Array<{ id: number; full_name: string; role: string } & any>>(
      `SELECT id, full_name, role FROM ${q('users')}
       WHERE role IN (${assignableRoles.map(() => '?').join(',')})
       ORDER BY full_name ASC`,
      assignableRoles,
    );

    return { assignments, campaigns, qaUsers };
  }

  async assignQaUser(
    campaignId: number,
    userId: number,
    actor: AuthUser,
    ipAddress?: string | null,
    schemaOverride?: string,
  ) {
    const role = this.assertQaAccess(actor);
    if (!QA_GLOBAL_ROLES.has(role)) {
      throw new ForbiddenException('Only admin, qa_director, or qa_manager can assign QA users');
    }
    if (!Number.isInteger(campaignId) || campaignId <= 0 || !Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException('Valid campaignId and userId are required');
    }

    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);

    const [campRows] = await pool.query<Array<{ id: number } & any>>(
      `SELECT id FROM ${q('campaigns')} WHERE id = ? LIMIT 1`,
      [campaignId],
    );
    if (campRows.length === 0) {
      throw new NotFoundException(`Campaign #${campaignId} not found`);
    }

    const [userRows] = await pool.query<Array<{ id: number; role: string } & any>>(
      `SELECT id, role FROM ${q('users')} WHERE id = ? LIMIT 1`,
      [userId],
    );
    if (userRows.length === 0 || !QA_ALLOWED_ROLES.has(normalizeRole(String(userRows[0].role)))) {
      throw new BadRequestException('Target user is not a valid QA user');
    }

    const [existing] = await pool.query<Array<{ id: number } & any>>(
      `SELECT id FROM ${q('qa_campaign_assignments')} WHERE campaign_id = ? AND user_id = ? LIMIT 1`,
      [campaignId, userId],
    );
    if (existing.length > 0) {
      return { id: Number(existing[0].id), campaign_id: campaignId, user_id: userId, duplicate: true };
    }

    const [res] = await pool.execute<any>(
      `INSERT INTO ${q('qa_campaign_assignments')} (campaign_id, user_id, assigned_by, assigned_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP())`,
      [campaignId, userId, actor.id],
    );

    await pool
      .execute(
        `INSERT INTO ${q('dbms_audit_logs')}
         (entity_type, entity_id, action, remarks, user_id, module_source, ip_address)
         VALUES ('qa_assignment', ?, 'assign_qa_campaign', ?, ?, 'm7b_qa', ?)`,
        [res.insertId, `Assigned user #${userId} to campaign #${campaignId}`, actor.id, ipAddress ?? null],
      )
      .catch(() => undefined);

    return { id: Number(res.insertId), campaign_id: campaignId, user_id: userId, duplicate: false };
  }

  async removeAssignment(
    id: number,
    actor: AuthUser,
    ipAddress?: string | null,
    schemaOverride?: string,
  ) {
    const role = this.assertQaAccess(actor);
    if (!QA_GLOBAL_ROLES.has(role)) {
      throw new ForbiddenException('Only admin, qa_director, or qa_manager can remove QA assignments');
    }
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);
    const [res] = await pool.execute<any>(
      `DELETE FROM ${q('qa_campaign_assignments')} WHERE id = ? LIMIT 1`,
      [id],
    );
    if (Number(res.affectedRows ?? 0) === 0) {
      throw new NotFoundException(`QA assignment #${id} not found`);
    }
    await pool
      .execute(
        `INSERT INTO ${q('dbms_audit_logs')}
         (entity_type, entity_id, action, remarks, user_id, module_source, ip_address)
         VALUES ('qa_assignment', ?, 'remove_qa_campaign', ?, ?, 'm7b_qa', ?)`,
        [id, `Removed QA assignment #${id}`, actor.id, ipAddress ?? null],
      )
      .catch(() => undefined);
    return { id, removed: true };
  }

  async listAssignmentRequests(user: AuthUser, schemaOverride?: string) {
    const role = this.assertQaAccess(user);
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);
    const isMgr = QA_GLOBAL_ROLES.has(role);

    const [rows] = await pool.query<Array<Record<string, unknown> & any>>(
      isMgr
        ? `SELECT r.id, r.requested_by, u.full_name AS requester_name, r.message, r.status,
                  r.created_at, r.resolved_by, r.resolved_at
           FROM ${q('qa_assignment_requests')} r
           LEFT JOIN ${q('users')} u ON u.id = r.requested_by
           ORDER BY r.id DESC`
        : `SELECT r.id, r.requested_by, u.full_name AS requester_name, r.message, r.status,
                  r.created_at, r.resolved_by, r.resolved_at
           FROM ${q('qa_assignment_requests')} r
           LEFT JOIN ${q('users')} u ON u.id = r.requested_by
           WHERE r.requested_by = ?
           ORDER BY r.id DESC`,
      isMgr ? [] : [user.id],
    );
    return rows;
  }

  async createAssignmentRequest(
    message: string,
    user: AuthUser,
    schemaOverride?: string,
  ) {
    this.assertQaAccess(user);
    const clean = String(message || '').trim();
    if (clean.length < 3) {
      throw new BadRequestException('Assignment request message (at least 3 characters) is required');
    }
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);
    const [res] = await pool.execute<any>(
      `INSERT INTO ${q('qa_assignment_requests')} (requested_by, message, status, created_at)
       VALUES (?, ?, 'Open', UTC_TIMESTAMP())`,
      [user.id, clean.slice(0, 1000)],
    );
    return { id: Number(res.insertId), status: 'Open', message: clean };
  }

  async resolveAssignmentRequest(
    id: number,
    status: 'Approved' | 'Rejected',
    actor: AuthUser,
    schemaOverride?: string,
  ) {
    const role = this.assertQaAccess(actor);
    if (!QA_GLOBAL_ROLES.has(role)) {
      throw new ForbiddenException('Only admin, qa_director, or qa_manager can resolve assignment requests');
    }
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);

    return withTransaction(async (conn) => {
      const [rows] = await conn.query<Array<{ id: number; status: string } & any>>(
        `SELECT id, status FROM ${q('qa_assignment_requests')} WHERE id = ? LIMIT 1`,
        [id],
      );
      if (rows.length === 0) {
        throw new NotFoundException(`Assignment request #${id} not found`);
      }
      await conn.execute(
        `UPDATE ${q('qa_assignment_requests')}
         SET status = ?, resolved_by = ?, resolved_at = UTC_TIMESTAMP()
         WHERE id = ?`,
        [status, actor.id, id],
      );
      await conn
        .execute(
          `INSERT INTO ${q('dbms_audit_logs')}
           (entity_type, entity_id, action, remarks, user_id, module_source)
           VALUES ('qa_assignment_request', ?, 'resolve_qa_request', ?, ?, 'm7b_qa')`,
          [id, `Resolved QA assignment request #${id} as ${status}`, actor.id],
        )
        .catch(() => undefined);
      return { id, status };
    });
  }
}
