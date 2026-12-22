import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { getPool, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

export const ALLOWED_EMAIL_STATUSES = [
  'Pending',
  'Sent',
  'Delivered',
  'Opened',
  'Bounced',
  'Unsubscribed',
  'No Response',
] as const;

export const ALLOWED_DELIVERY_STATUSES = [
  'Pending',
  'Delivered',
  'Accepted',
  'Rejected',
] as const;

const FULL_VISIBILITY_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
]);

const DELIVERY_ADMIN_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
]);

@Injectable()
export class MarketingService {
  private async getVisibleCampaignIds(user: AuthUser): Promise<number[] | null> {
    const role = normalizeRole(user.role);
    if (FULL_VISIBILITY_ROLES.has(role)) {
      return null;
    }
    const [rows] = await getPool().execute(
      `SELECT DISTINCT campaign_id FROM campaign_user_assignments WHERE user_id = ?`,
      [user.id],
    );
    return (rows as any[]).map((r) => Number(r.campaign_id)).filter((id) => id > 0);
  }

  private buildScopeWhere(
    visibleIds: number[] | null,
    campaignId?: number,
  ): { clause: string; params: any[] } {
    if (visibleIds === null) {
      if (campaignId && campaignId > 0) {
        return { clause: 'l.campaign_id = ?', params: [campaignId] };
      }
      return { clause: '1=1', params: [] };
    }
    if (visibleIds.length === 0) {
      return { clause: '1=0', params: [] };
    }
    if (campaignId && campaignId > 0) {
      if (!visibleIds.includes(campaignId)) {
        return { clause: '1=0', params: [] };
      }
      return { clause: 'l.campaign_id = ?', params: [campaignId] };
    }
    const placeholders = visibleIds.map(() => '?').join(', ');
    return { clause: `l.campaign_id IN (${placeholders})`, params: [...visibleIds] };
  }

  async getDashboard(
    user: AuthUser,
    filters: { campaignId?: number; dateFrom?: string; dateTo?: string },
  ): Promise<any> {
    const visibleIds = await this.getVisibleCampaignIds(user);
    const scope = this.buildScopeWhere(visibleIds, filters.campaignId);
    const whereParts = [scope.clause];
    const params = [...scope.params];

    if (filters.dateFrom) {
      whereParts.push('DATE(l.created_at) >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      whereParts.push('DATE(l.created_at) <= ?');
      params.push(filters.dateTo);
    }
    const whereSql = whereParts.join(' AND ');

    const [[totals]]: any = await getPool().execute(
      `SELECT
         COUNT(*) AS totalLeads,
         SUM(CASE WHEN COALESCE(l.email_status, 'Pending') = 'Delivered' THEN 1 ELSE 0 END) AS emailDelivered,
         SUM(CASE WHEN l.email_status = 'Opened' THEN 1 ELSE 0 END) AS emailOpened,
         SUM(CASE WHEN l.email_status = 'Bounced' THEN 1 ELSE 0 END) AS emailBounced,
         SUM(CASE WHEN l.qa_status = 'Qualified' THEN 1 ELSE 0 END) AS qaQualified,
         SUM(CASE WHEN l.client_delivery_status = 'Delivered' THEN 1 ELSE 0 END) AS clientDelivered,
         SUM(CASE WHEN l.client_delivery_status = 'Accepted' THEN 1 ELSE 0 END) AS clientAccepted,
         SUM(CASE WHEN l.client_delivery_status = 'Rejected' THEN 1 ELSE 0 END) AS clientRejected
       FROM leads l
       WHERE ${whereSql}`,
      params,
    );

    const [emailBreakdown] = await getPool().execute(
      `SELECT COALESCE(l.email_status, 'Pending') AS status, COUNT(*) AS count
       FROM leads l
       WHERE ${whereSql}
       GROUP BY COALESCE(l.email_status, 'Pending')
       ORDER BY count DESC`,
      params,
    );

    const [deliveryBreakdown] = await getPool().execute(
      `SELECT COALESCE(l.client_delivery_status, 'Pending') AS status, COUNT(*) AS count
       FROM leads l
       WHERE ${whereSql}
       GROUP BY COALESCE(l.client_delivery_status, 'Pending')
       ORDER BY count DESC`,
      params,
    );

    return {
      totals: {
        totalLeads: Number(totals?.totalLeads ?? 0),
        emailDelivered: Number(totals?.emailDelivered ?? 0),
        emailOpened: Number(totals?.emailOpened ?? 0),
        emailBounced: Number(totals?.emailBounced ?? 0),
        qaQualified: Number(totals?.qaQualified ?? 0),
        clientDelivered: Number(totals?.clientDelivered ?? 0),
        clientAccepted: Number(totals?.clientAccepted ?? 0),
        clientRejected: Number(totals?.clientRejected ?? 0),
      },
      emailBreakdown,
      deliveryBreakdown,
    };
  }

  async getEmailLeads(
    user: AuthUser,
    query: {
      campaignId?: number;
      emailStatus?: string;
      qaStatus?: string;
      deliveryStatus?: string;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: number;
      perPage?: number;
    },
  ): Promise<any> {
    const visibleIds = await this.getVisibleCampaignIds(user);
    const scope = this.buildScopeWhere(visibleIds, query.campaignId);
    const whereParts = [scope.clause];
    const params = [...scope.params];

    if (query.emailStatus && query.emailStatus !== 'All') {
      whereParts.push("COALESCE(l.email_status, 'Pending') = ?");
      params.push(query.emailStatus);
    }
    if (query.qaStatus && query.qaStatus !== 'All') {
      whereParts.push('l.qa_status = ?');
      params.push(query.qaStatus);
    }
    if (query.deliveryStatus && query.deliveryStatus !== 'All') {
      whereParts.push("COALESCE(l.client_delivery_status, 'Pending') = ?");
      params.push(query.deliveryStatus);
    }
    if (query.search) {
      const like = `%${query.search}%`;
      whereParts.push(
        '(l.lead_id LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company_name LIKE ?)',
      );
      params.push(like, like, like, like, like);
    }
    if (query.dateFrom) {
      whereParts.push('DATE(l.created_at) >= ?');
      params.push(query.dateFrom);
    }
    if (query.dateTo) {
      whereParts.push('DATE(l.created_at) <= ?');
      params.push(query.dateTo);
    }

    const whereSql = whereParts.join(' AND ');
    const page = Math.max(1, query.page ?? 1);
    const perPage = Math.min(200, Math.max(10, query.perPage ?? 25));
    const offset = (page - 1) * perPage;

    const [[countRow]]: any = await getPool().execute(
      `SELECT COUNT(*) AS total FROM leads l WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total ?? 0);

    const [rows] = await getPool().execute(
      `SELECT
         l.id,
         l.lead_id,
         l.campaign_id,
         c.name AS campaign_name,
         l.first_name,
         l.last_name,
         l.job_title,
         l.email,
         l.contact_phone,
         l.company_name,
         COALESCE(l.email_status, 'Pending') AS email_status,
         l.email_status_comment,
         l.qa_status,
         COALESCE(l.client_delivery_status, 'Pending') AS client_delivery_status,
         l.created_at
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${whereSql}
       ORDER BY l.id DESC
       LIMIT ${perPage} OFFSET ${offset}`,
      params,
    );

    return {
      items: rows,
      total,
      page,
      perPage,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    };
  }

  async updateEmailLead(
    user: AuthUser,
    leadId: number,
    input: {
      email_status: string;
      email_status_comment?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      job_title?: string | null;
      email?: string | null;
      company_name?: string | null;
    },
  ) {
    if (!ALLOWED_EMAIL_STATUSES.includes(input.email_status as any)) {
      throw new BadRequestException('Invalid email status');
    }

    const visibleIds = await this.getVisibleCampaignIds(user);

    return withTransaction(async (conn) => {
      const [rows]: any = await conn.execute(
        `SELECT id, campaign_id, email_status, qa_status FROM leads WHERE id = ? LIMIT 1 FOR UPDATE`,
        [leadId],
      );
      const lead = rows[0];
      if (!lead) {
        throw new NotFoundException('Lead not found');
      }
      if (visibleIds !== null && !visibleIds.includes(Number(lead.campaign_id))) {
        throw new ForbiddenException('Not allowed to access this campaign lead');
      }

      const emailComment = (input.email_status_comment ?? '').trim();
      const updates: string[] = [
        'email_status = ?',
        'email_status_comment = ?',
        'email_status_updated_by = ?',
        'email_status_updated_at = NOW()',
        'updated_by = ?',
      ];
      const params: any[] = [input.email_status, emailComment || null, user.id, user.id];

      if (input.first_name !== undefined) {
        updates.push('first_name = ?');
        params.push(input.first_name || null);
      }
      if (input.last_name !== undefined) {
        updates.push('last_name = ?');
        params.push(input.last_name || null);
      }
      if (input.job_title !== undefined) {
        updates.push('job_title = ?');
        params.push(input.job_title || null);
      }
      if (input.email !== undefined) {
        updates.push('email = ?');
        params.push(input.email || null);
      }
      if (input.company_name !== undefined) {
        updates.push('company_name = ?');
        params.push(input.company_name || null);
      }

      // Legacy rule: Bounced email automatically disqualifies QA status
      if (input.email_status === 'Bounced') {
        const qaComment = emailComment ? `Email bounced: ${emailComment}` : 'Email bounced';
        updates.push("qa_status = 'Disqualified'", 'qa_reviewed_by = ?', 'qa_updated_at = NOW()', 'qa_comment = ?');
        params.push(user.id, qaComment);
      }

      params.push(leadId);
      await conn.execute(`UPDATE leads SET ${updates.join(', ')} WHERE id = ? LIMIT 1`, params);

      await conn.execute(
        `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
         VALUES (?, ?, 'email_status_updated', ?, NOW())`,
        [
          leadId,
          user.id,
          JSON.stringify({
            from: lead.email_status || 'Pending',
            to: input.email_status,
            comment: emailComment || null,
          }),
        ],
      );

      const [updated]: any = await conn.execute(
        `SELECT id, lead_id, email_status, email_status_comment, qa_status, qa_comment, client_delivery_status
         FROM leads WHERE id = ? LIMIT 1`,
        [leadId],
      );
      return updated[0];
    });
  }

  async updateDeliveryStatus(
    user: AuthUser,
    leadId: number,
    input: { client_delivery_status: string; comment?: string | null },
  ) {
    const role = normalizeRole(user.role);
    if (!DELIVERY_ADMIN_ROLES.has(role)) {
      throw new ForbiddenException('Only authorized directors/admins can update client delivery status');
    }
    if (!ALLOWED_DELIVERY_STATUSES.includes(input.client_delivery_status as any)) {
      throw new BadRequestException('Invalid client delivery status');
    }

    return withTransaction(async (conn) => {
      const [rows]: any = await conn.execute(
        `SELECT id, client_delivery_status FROM leads WHERE id = ? LIMIT 1 FOR UPDATE`,
        [leadId],
      );
      const lead = rows[0];
      if (!lead) {
        throw new NotFoundException('Lead not found');
      }

      await conn.execute(
        `UPDATE leads SET client_delivery_status = ?, updated_by = ? WHERE id = ? LIMIT 1`,
        [input.client_delivery_status, user.id, leadId],
      );

      await conn.execute(
        `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
         VALUES (?, ?, 'delivery_status_updated', ?, NOW())`,
        [
          leadId,
          user.id,
          JSON.stringify({
            from: lead.client_delivery_status || 'Pending',
            to: input.client_delivery_status,
            comment: input.comment || null,
          }),
        ],
      );

      const [updated]: any = await conn.execute(
        `SELECT id, lead_id, qa_status, client_delivery_status FROM leads WHERE id = ? LIMIT 1`,
        [leadId],
      );
      return updated[0];
    });
  }
}
