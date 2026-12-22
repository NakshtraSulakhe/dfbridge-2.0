import { ForbiddenException, Injectable } from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

const FULL_REVENUE_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'finance',
]);

const SALES_SCOPED_ROLES = new Set([
  'sales_director',
  'sales_manager',
  'sdr',
]);

@Injectable()
export class RevenueService {
  private assertRevenueAccess(user: AuthUser): 'global' | 'sales' {
    const role = normalizeRole(user.role);
    if (FULL_REVENUE_ROLES.has(role)) return 'global';
    if (SALES_SCOPED_ROLES.has(role)) return 'sales';
    throw new ForbiddenException('Insufficient permissions to access revenue analytics');
  }

  async getLatestUsdInrRate(): Promise<number> {
    const [[row]]: any = await getPool().execute(
      `SELECT usd_inr FROM fx_rates ORDER BY rate_date DESC, id DESC LIMIT 1`,
    );
    const rate = Number(row?.usd_inr ?? 0);
    return rate > 0 ? rate : 83.0;
  }

  toUsd(amount: number, currency: string | null | undefined, usdInr: number): number {
    const cur = String(currency ?? 'USD').trim().toUpperCase();
    if (cur === 'INR') {
      return Number((amount / usdInr).toFixed(2));
    }
    return Number(amount.toFixed(2));
  }

  async getDashboard(
    user: AuthUser,
    filters: { dateFrom?: string; dateTo?: string; clientId?: number },
  ): Promise<any> {
    const scope = this.assertRevenueAccess(user);
    const usdInr = await this.getLatestUsdInrRate();

    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (scope === 'sales') {
      where.push('sco.owner_id = ?');
      params.push(user.id);
    }
    if (filters.clientId && filters.clientId > 0) {
      where.push('c.client_id = ?');
      params.push(filters.clientId);
    }

    const leadDateWhere: string[] = [];
    const leadDateParams: any[] = [];
    if (filters.dateFrom) {
      leadDateWhere.push('DATE(l.created_at) >= ?');
      leadDateParams.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      leadDateWhere.push('DATE(l.created_at) <= ?');
      leadDateParams.push(filters.dateTo);
    }
    const leadDateSql = leadDateWhere.length > 0 ? `AND ${leadDateWhere.join(' AND ')}` : '';

    const [rows] = await getPool().execute(
      `SELECT
         c.id AS campaign_id,
         c.name AS campaign_name,
         d.code AS campaign_code,
         d.client_code,
         COALESCE(d.cpl, 0) AS cpl,
         COALESCE(d.cpl_currency, 'USD') AS cpl_currency,
         COALESCE(d.total_leads, 0) AS total_leads,
         SUM(CASE WHEN l.client_delivery_status IN ('Accepted', 'Delivered') ${leadDateSql} THEN 1 ELSE 0 END) AS approved_count,
         SUM(CASE WHEN l.client_delivery_status = 'Rejected' ${leadDateSql} THEN 1 ELSE 0 END) AS rejected_count
       FROM campaigns c
       INNER JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN sales_client_ownership sco ON sco.client_id = c.client_id
       LEFT JOIN leads l ON l.campaign_id = c.id
       WHERE ${where.join(' AND ')}
       GROUP BY c.id, c.name, d.code, d.client_code, d.cpl, d.cpl_currency, d.total_leads
       ORDER BY c.id DESC
       LIMIT 200`,
      [...leadDateParams, ...leadDateParams, ...params],
    );

    let allocatedUsd = 0;
    let generatedUsd = 0;

    const campaigns = (rows as any[]).map((r) => {
      const cpl = Number(r.cpl ?? 0);
      const totalLeads = Number(r.total_leads ?? 0);
      const approved = Number(r.approved_count ?? 0);
      const rejected = Number(r.rejected_count ?? 0);

      const allocUsd = this.toUsd(cpl * totalLeads, r.cpl_currency, usdInr);
      const genUsd = this.toUsd(cpl * (approved + rejected), r.cpl_currency, usdInr);
      const pendUsd = Number(Math.max(0, allocUsd - genUsd).toFixed(2));

      allocatedUsd = Number((allocatedUsd + allocUsd).toFixed(2));
      generatedUsd = Number((generatedUsd + genUsd).toFixed(2));

      return {
        campaign_id: Number(r.campaign_id),
        campaign_name: r.campaign_name,
        campaign_code: r.campaign_code,
        client_code: r.client_code,
        cpl,
        cpl_currency: r.cpl_currency,
        total_leads: totalLeads,
        approved_count: approved,
        rejected_count: rejected,
        allocated_usd: allocUsd,
        generated_usd: genUsd,
        pending_usd: pendUsd,
      };
    });

    const pendingUsd = Number(Math.max(0, allocatedUsd - generatedUsd).toFixed(2));

    return {
      fx_usd_inr: usdInr,
      totals: {
        allocated_usd: allocatedUsd,
        generated_usd: generatedUsd,
        pending_usd: pendingUsd,
      },
      campaigns,
    };
  }
}
