import { ForbiddenException, Injectable } from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { SalesHierarchyService } from '../hierarchy/sales-hierarchy.service';

@Injectable()
export class SalesTargetsService extends BaseRepository {
  constructor(private readonly hierarchyService: SalesHierarchyService) {
    super();
  }

  async getDashboardSummary(actor: AuthUser) {
    const scopeIds = await this.hierarchyService.getScopeUserIds(actor);
    const scopeCond =
      scopeIds === null
        ? '1=1'
        : scopeIds.length > 0
          ? `owner_id IN (${scopeIds.map(() => '?').join(',')})`
          : '0=1';
    const params = scopeIds === null ? [] : scopeIds;

    const [pipeline, overdueRow, dueTodayRow, recentProspects] = await Promise.all([
      this.findMany<{ status: string; count: number; totalValue: number }>(
        `SELECT status, COUNT(*) AS count, COALESCE(SUM(expected_opportunity_size), 0) AS totalValue
         FROM sales_leads
         WHERE ${scopeCond}
         GROUP BY status`,
        params,
      ),
      this.findOne<{ c: number }>(
        `SELECT COUNT(*) AS c FROM sales_leads
         WHERE ${scopeCond}
           AND next_follow_up_at IS NOT NULL AND next_follow_up_at < NOW()
           AND status NOT IN ('Closed Won', 'Closed Lost')`,
        params,
      ),
      this.findOne<{ c: number }>(
        `SELECT COUNT(*) AS c FROM sales_leads
         WHERE ${scopeCond}
           AND next_follow_up_at IS NOT NULL AND DATE(next_follow_up_at) = CURDATE()
           AND status NOT IN ('Closed Won', 'Closed Lost')`,
        params,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT id, company_name AS companyName, status, priority, next_follow_up_at AS nextFollowUpAt, updated_at AS updatedAt
         FROM sales_leads
         WHERE ${scopeCond}
         ORDER BY updated_at DESC
         LIMIT 8`,
        params,
      ),
    ]);

    return {
      pipeline,
      overdueCount: Number(overdueRow?.c ?? 0),
      dueTodayCount: Number(dueTodayRow?.c ?? 0),
      recentProspects,
    };
  }

  async getTargetsForMonth(year: number, month: number, actor: AuthUser) {
    const scopeIds = await this.hierarchyService.getScopeUserIds(actor);
    const userFilter =
      scopeIds === null
        ? "role IN ('sales_director', 'sales_manager', 'sdr')"
        : scopeIds.length > 0
          ? `id IN (${scopeIds.map(() => '?').join(',')})`
          : '0=1';
    const userParams = scopeIds === null ? [] : scopeIds;

    const assignable = await this.findMany<{
      id: number;
      fullName: string;
      role: string;
      jobTitle: string | null;
    }>(
      `SELECT id, full_name AS fullName, role, job_title AS jobTitle
       FROM users
       WHERE is_active = 1 AND ${userFilter}
       ORDER BY FIELD(role, 'sales_director', 'sales_manager', 'sdr'), full_name ASC`,
      userParams,
    );

    const latestFx = await this.findOne<{ rateDate: string; usdInr: number }>(
      'SELECT DATE_FORMAT(rate_date, "%Y-%m-%d") AS rateDate, usd_inr AS usdInr FROM fx_rates ORDER BY rate_date DESC LIMIT 1',
    );

    if (assignable.length === 0) {
      return { year, month, fxRate: latestFx, items: [] };
    }

    const ids = assignable.map((u) => u.id);
    const inSql = ids.map(() => '?').join(',');

    const [targets, commSettings, actualAccounts, paidInvoices, paidCommissions] = await Promise.all([
      this.findMany<Record<string, unknown>>(
        `SELECT user_id AS userId, target_new_accounts AS targetNewAccounts, target_revenue_usd AS targetRevenueUsd
         FROM sales_targets WHERE year = ? AND month = ? AND user_id IN (${inSql})`,
        [year, month, ...ids],
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT user_id AS userId, commission_percent AS commissionPercent
         FROM sales_commission_settings WHERE user_id IN (${inSql})`,
        ids,
      ),
      this.findMany<{ userId: number; cnt: number }>(
        `SELECT sco.owner_id AS userId, COUNT(*) AS cnt
         FROM sales_client_ownership sco
         WHERE YEAR(sco.assigned_at) = ? AND MONTH(sco.assigned_at) = ? AND sco.owner_id IN (${inSql})
         GROUP BY sco.owner_id`,
        [year, month, ...ids],
      ),
      this.findMany<{ userId: number; usdTotal: number; inrTotal: number }>(
        `SELECT sales_owner_id AS userId,
                COALESCE(SUM(CASE WHEN currency = 'USD' THEN total ELSE 0 END), 0) AS usdTotal,
                COALESCE(SUM(CASE WHEN currency = 'INR' THEN total ELSE 0 END), 0) AS inrTotal
         FROM revenue_invoices
         WHERE sales_owner_id IN (${inSql})
           AND status = 'Paid'
           AND YEAR(COALESCE(paid_at, updated_at, created_at)) = ?
           AND MONTH(COALESCE(paid_at, updated_at, created_at)) = ?
         GROUP BY sales_owner_id`,
        [...ids, year, month],
      ),
      this.findMany<{ userId: number; monthComm: number }>(
        `SELECT sales_user_id AS userId, COALESCE(SUM(commission_amount), 0) AS monthComm
         FROM sales_commissions
         WHERE sales_user_id IN (${inSql})
           AND status = 'paid'
           AND YEAR(COALESCE(paid_at, created_at)) = ?
           AND MONTH(COALESCE(paid_at, created_at)) = ?
         GROUP BY sales_user_id`,
        [...ids, year, month],
      ),
    ]);

    const tMap = new Map(targets.map((r) => [Number(r.userId), r]));
    const cMap = new Map(commSettings.map((r) => [Number(r.userId), Number(r.commissionPercent || 0)]));
    const aMap = new Map(actualAccounts.map((r) => [Number(r.userId), Number(r.cnt || 0)]));
    const rMap = new Map(paidInvoices.map((r) => [Number(r.userId), r]));
    const pMap = new Map(paidCommissions.map((r) => [Number(r.userId), Number(r.monthComm || 0)]));

    const items = assignable.map((u) => {
      const t = tMap.get(u.id);
      const rev = rMap.get(u.id);
      return {
        userId: u.id,
        fullName: u.fullName,
        role: u.role,
        jobTitle: u.jobTitle,
        targetNewAccounts: Number(t?.targetNewAccounts ?? 0),
        targetRevenueUsd: Number(t?.targetRevenueUsd ?? 0),
        commissionPercent: cMap.get(u.id) ?? 0,
        actualNewAccounts: aMap.get(u.id) ?? 0,
        actualRevenueUsd: Number(rev?.usdTotal ?? 0),
        actualRevenueInr: Number(rev?.inrTotal ?? 0),
        paidCommission: pMap.get(u.id) ?? 0,
      };
    });

    return { year, month, fxRate: latestFx, items };
  }

  async saveTargetsForMonth(
    year: number,
    month: number,
    entries: Array<{
      userId: number;
      targetNewAccounts: number;
      targetRevenueUsd: number;
      commissionPercent: number;
    }>,
    actor: AuthUser,
  ) {
    if (!this.hierarchyService.isDirectorOrAdmin(actor.role, actor.permissions)) {
      throw new ForbiddenException('Only Sales Director or Admin can assign sales targets');
    }

    return withTransaction(async (conn) => {
      let saved = 0;
      for (const e of entries) {
        const pct = Math.min(100, Math.max(0, Number(e.commissionPercent || 0)));
        const existing = await this.findOne<{ id: number }>(
          'SELECT id FROM sales_targets WHERE user_id = ? AND year = ? AND month = ? LIMIT 1',
          [e.userId, year, month],
          conn,
        );
        if (existing) {
          await this.execute(
            `UPDATE sales_targets
             SET target_new_accounts = ?, target_revenue_usd = ?, assigned_by = ?, assigned_at = NOW()
             WHERE id = ?`,
            [Math.max(0, e.targetNewAccounts), Math.max(0, e.targetRevenueUsd), actor.id, existing.id],
            conn,
          );
        } else {
          await this.execute(
            `INSERT INTO sales_targets (user_id, year, month, target_new_accounts, target_revenue_usd, assigned_by, assigned_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())`,
            [e.userId, year, month, Math.max(0, e.targetNewAccounts), Math.max(0, e.targetRevenueUsd), actor.id],
            conn,
          );
        }

        await this.execute(
          `INSERT INTO sales_commission_settings (user_id, commission_percent, updated_by, updated_at)
           VALUES (?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE
             commission_percent = VALUES(commission_percent),
             updated_by = VALUES(updated_by),
             updated_at = NOW()`,
          [e.userId, pct, actor.id],
          conn,
        );
        saved++;
      }
      return { saved };
    });
  }

  /**
   * Exact port of getSalesRevenueProgress() from includes/functions.php (lines 7348-7419).
   * Computes allocated_usd, generated_usd, and pending_usd from scoped clients' campaigns
   * and getCampaignLeadTableStats() (approved = Qualified, rejected = Disqualified).
   */
  async getSalesRevenueProgress(actor: AuthUser) {
    const scopeIds = await this.hierarchyService.getScopeUserIds(actor);
    let clientIds: number[] = [];

    if (scopeIds === null) {
      const rows = await this.findMany<{ clientId: number }>(
        'SELECT DISTINCT client_id AS clientId FROM sales_client_ownership WHERE client_id > 0',
      );
      clientIds = rows.map((r) => Number(r.clientId));
    } else if (scopeIds.length > 0) {
      const inSql = scopeIds.map(() => '?').join(',');
      const rows = await this.findMany<{ clientId: number }>(
        `SELECT DISTINCT client_id AS clientId
         FROM sales_client_ownership
         WHERE client_id > 0 AND (owner_id IN (${inSql}) OR manager_id IN (${inSql}))`,
        [...scopeIds, ...scopeIds],
      );
      clientIds = rows.map((r) => Number(r.clientId));
    }

    if (clientIds.length === 0) {
      return { allocatedUsd: 0, generatedUsd: 0, pendingUsd: 0, clients: 0, campaigns: 0 };
    }

    const latestFx = await this.findOne<{ usdInr: number }>(
      'SELECT usd_inr AS usdInr FROM fx_rates ORDER BY rate_date DESC LIMIT 1',
    );
    const usdInr = Number(latestFx?.usdInr || 0) > 0 ? Number(latestFx!.usdInr) : 84;

    const cInSql = clientIds.map(() => '?').join(',');
    const campRows = await this.findMany<{
      campaignId: number;
      totalLeads: number | null;
      cpl: number | null;
      cplCurrency: string | null;
    }>(
      `SELECT c.id AS campaignId, d.total_leads AS totalLeads, d.cpl, d.cpl_currency AS cplCurrency
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       WHERE d.client_id IN (${cInSql})`,
      clientIds,
    );

    const validCamps = campRows.filter((r) => Number(r.campaignId) > 0 && Number(r.cpl || 0) > 0);
    if (validCamps.length === 0) {
      return {
        allocatedUsd: 0,
        generatedUsd: 0,
        pendingUsd: 0,
        clients: clientIds.length,
        campaigns: 0,
      };
    }

    const campIds = validCamps.map((r) => Number(r.campaignId));
    const leadInSql = campIds.map(() => '?').join(',');
    const statsRows = await this.findMany<{
      campaignId: number;
      approved: number;
      rejected: number;
    }>(
      `SELECT campaign_id AS campaignId,
              SUM(CASE WHEN qa_status = 'Qualified' THEN 1 ELSE 0 END) AS approved,
              SUM(CASE WHEN qa_status = 'Disqualified' THEN 1 ELSE 0 END) AS rejected
       FROM leads
       WHERE campaign_id IN (${leadInSql})
       GROUP BY campaign_id`,
      campIds,
    );
    const statsMap = new Map(
      statsRows.map((s) => [Number(s.campaignId), Number(s.approved || 0) + Number(s.rejected || 0)]),
    );

    let allocatedUsd = 0;
    let generatedUsd = 0;
    for (const r of validCamps) {
      const rawCpl = Number(r.cpl || 0);
      const cplUsd =
        String(r.cplCurrency || 'USD').toUpperCase() === 'INR' ? rawCpl / usdInr : rawCpl;
      const tl = Number(r.totalLeads || 0);
      if (tl > 0) allocatedUsd += cplUsd * tl;
      const delivered = statsMap.get(Number(r.campaignId)) ?? 0;
      if (delivered > 0) generatedUsd += cplUsd * delivered;
    }

    const pendingUsd = Math.max(0, allocatedUsd - generatedUsd);
    return {
      allocatedUsd: Number(allocatedUsd.toFixed(2)),
      generatedUsd: Number(generatedUsd.toFixed(2)),
      pendingUsd: Number(pendingUsd.toFixed(2)),
      clients: clientIds.length,
      campaigns: validCamps.length,
    };
  }
}
