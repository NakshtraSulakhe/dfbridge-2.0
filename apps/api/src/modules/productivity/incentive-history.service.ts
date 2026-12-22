import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

const APPROVER_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'hr',
  'finance',
]);

@Injectable()
export class IncentiveHistoryService {
  private canViewAll(user: AuthUser): boolean {
    return APPROVER_ROLES.has(normalizeRole(user.role));
  }

  async getHistory(
    user: AuthUser,
    query: {
      from?: string;
      to?: string;
      agentId?: number;
      approvalStatus?: string;
      paymentStatus?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<any> {
    const canAll = this.canViewAll(user);
    const effectiveAgentId = canAll ? (query.agentId ?? 0) : Number(user.id);

    const from = query.from || `${new Date().toISOString().slice(0, 7)}-01`;
    const to = query.to || new Date().toISOString().slice(0, 10);
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 50));
    const offset = (page - 1) * limit;

    const where: string[] = ['p.work_date BETWEEN ? AND ?'];
    const params: any[] = [from, to];

    if (effectiveAgentId > 0) {
      where.push('p.agent_id = ?');
      params.push(effectiveAgentId);
    }
    if (query.approvalStatus) {
      where.push('p.approval_status = ?');
      params.push(query.approvalStatus);
    }
    if (query.paymentStatus) {
      where.push('p.payment_status = ?');
      params.push(query.paymentStatus);
    }

    const whereSql = where.join(' AND ');

    const [[sumRow]]: any = await getPool().execute(
      `SELECT
         COUNT(*) AS total_records,
         COALESCE(SUM(p.total_incentive), 0.00) AS total_incentive,
         COALESCE(SUM(CASE WHEN p.payment_status = 'paid' THEN p.total_incentive ELSE 0.00 END), 0.00) AS paid_total,
         COALESCE(SUM(CASE WHEN p.payment_status != 'paid' AND p.approval_status = 'approved' THEN p.total_incentive ELSE 0.00 END), 0.00) AS approved_unpaid_total
       FROM daily_incentive_payouts p
       WHERE ${whereSql}`,
      params,
    );

    const [rows] = await getPool().execute(
      `SELECT
         p.*,
         u.full_name AS agent_name,
         u.employee_id,
         u.department,
         appr.full_name AS approved_by_name,
         (SELECT provider_reference FROM incentive_payment_attempts WHERE payout_id = p.id AND attempt_status = 'success' ORDER BY id DESC LIMIT 1) AS payment_reference
       FROM daily_incentive_payouts p
       INNER JOIN users u ON u.id = p.agent_id
       LEFT JOIN users appr ON appr.id = p.approved_by
       WHERE ${whereSql}
       ORDER BY p.work_date DESC, p.total_incentive DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params,
    );

    return {
      summary: {
        total_records: Number(sumRow?.total_records ?? 0),
        total_incentive: Number(sumRow?.total_incentive ?? 0),
        paid_total: Number(sumRow?.paid_total ?? 0),
        approved_unpaid_total: Number(sumRow?.approved_unpaid_total ?? 0),
      },
      items: rows,
      page,
      limit,
    };
  }

  async getPayoutStatusDetail(user: AuthUser, payoutId: number): Promise<any> {
    const [[row]]: any = await getPool().execute(
      `SELECT p.*, u.full_name AS agent_name
       FROM daily_incentive_payouts p
       INNER JOIN users u ON u.id = p.agent_id
       WHERE p.id = ? LIMIT 1`,
      [payoutId],
    );
    if (!row) {
      throw new NotFoundException('Incentive payout record not found');
    }
    if (!this.canViewAll(user) && Number(row.agent_id) !== Number(user.id)) {
      throw new ForbiddenException('You can only view your own incentive records');
    }

    const [events] = await getPool().execute(
      `SELECT * FROM incentive_payout_events WHERE payout_id = ? ORDER BY id ASC`,
      [payoutId],
    );

    return {
      payout: row,
      events,
    };
  }
}
