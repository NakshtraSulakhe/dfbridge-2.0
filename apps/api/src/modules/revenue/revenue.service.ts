import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { SalesHierarchyService } from '../sales/hierarchy/sales-hierarchy.service';
import { RevenueCalculationService } from './revenue-calculation.service';

const GLOBAL_REVENUE_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'finance',
]);

const SALES_REVENUE_ROLES = new Set([
  'sales_director',
  'sales_manager',
  'sdr',
]);

const VENDOR_REVENUE_ROLES = new Set([
  'vendor_admin',
  'vendor_user',
]);

export interface DashboardQuery {
  rangePreset?: string;
  dateFrom?: string;
  dateTo?: string;
  month?: string;
  currency?: string;
  clientId?: number;
  q?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortDir?: string;
}

export interface AgentRoiQuery {
  month?: string;
  agentId?: number;
}

export interface VendorRevenueQuery {
  vendorId?: number;
  dateFrom?: string;
  dateTo?: string;
}

type RevenueScope = 'global' | 'sales_all' | 'sales_scoped';

@Injectable()
export class RevenueService {
  constructor(
    private readonly calc: RevenueCalculationService = new RevenueCalculationService(),
    @Optional() private readonly hierarchyService?: SalesHierarchyService,
  ) {}

  private assertRevenueAccess(user: AuthUser): RevenueScope {
    const role = normalizeRole(user.role);
    if (GLOBAL_REVENUE_ROLES.has(role) || (user.permissions ?? []).includes('*')) {
      return 'global';
    }
    if (role === 'sales_director') {
      return 'sales_all';
    }
    if (SALES_REVENUE_ROLES.has(role)) {
      return 'sales_scoped';
    }
    throw new ForbiddenException('Insufficient permissions to access revenue analytics');
  }

  private assertAgentRoiAccess(user: AuthUser): void {
    const role = normalizeRole(user.role);
    if (
      GLOBAL_REVENUE_ROLES.has(role) ||
      role === 'sales_director' ||
      (user.permissions ?? []).includes('*')
    ) {
      return;
    }
    throw new ForbiddenException('Insufficient permissions to access Agent ROI');
  }

  private assertVendorRevenueAccess(
    user: AuthUser,
    requestedVendorId?: number,
  ): { isGlobal: boolean; vendorId: number } {
    const role = normalizeRole(user.role);
    const isGlobal =
      GLOBAL_REVENUE_ROLES.has(role) || (user.permissions ?? []).includes('*');

    if (isGlobal) {
      return {
        isGlobal: true,
        vendorId: requestedVendorId && requestedVendorId > 0 ? requestedVendorId : 0,
      };
    }

    if (VENDOR_REVENUE_ROLES.has(role)) {
      const ownVendorId = Number(user.vendorId ?? 0);
      if (ownVendorId <= 0) {
        throw new ForbiddenException('Vendor account is not linked to a vendor');
      }
      if (
        requestedVendorId &&
        requestedVendorId > 0 &&
        requestedVendorId !== ownVendorId
      ) {
        throw new ForbiddenException('Cross-vendor access is not permitted');
      }
      return { isGlobal: false, vendorId: ownVendorId };
    }

    throw new ForbiddenException('Insufficient permissions to access vendor revenue');
  }

  private async resolveSalesScopedClientIds(
    user: AuthUser,
    scope: RevenueScope,
  ): Promise<number[] | null> {
    if (scope === 'global') return null;

    if (scope === 'sales_all') {
      const [rows]: any = await getPool().execute(
        `SELECT DISTINCT client_id FROM sales_client_ownership WHERE client_id > 0`,
      );
      return (rows as any[]).map((r) => Number(r.client_id)).filter((id) => id > 0);
    }

    let scopeUserIds: number[] = [user.id];
    if (this.hierarchyService) {
      const resolved = await this.hierarchyService.getScopeUserIds(user);
      if (resolved === null) return null;
      scopeUserIds = resolved;
    } else if (normalizeRole(user.role) === 'sales_manager') {
      const [sdrRows]: any = await getPool().execute(
        `SELECT sm.sdr_user_id
         FROM sales_manager_sdr_map sm
         JOIN (
           SELECT sdr_user_id, MAX(id) AS max_id
           FROM sales_manager_sdr_map
           GROUP BY sdr_user_id
         ) latest ON latest.max_id = sm.id
         WHERE sm.manager_user_id = ?`,
        [user.id],
      );
      const sdrIds = (sdrRows as any[]).map((r) => Number(r.sdr_user_id)).filter((id) => id > 0);
      scopeUserIds = Array.from(new Set([user.id, ...sdrIds]));
    }

    if (scopeUserIds.length === 0) return [];
    const inSql = scopeUserIds.map(() => '?').join(',');
    const [rows]: any = await getPool().execute(
      `SELECT DISTINCT client_id
       FROM sales_client_ownership
       WHERE client_id > 0 AND (owner_id IN (${inSql}) OR manager_id IN (${inSql}))`,
      [...scopeUserIds, ...scopeUserIds],
    );
    return (rows as any[]).map((r) => Number(r.client_id)).filter((id) => id > 0);
  }

  private resolveMonthYear(monthInput: string | undefined, fallbackDate: string): {
    monthStr: string;
    year: number;
    month: number;
  } {
    const candidate = String(monthInput ?? '').trim();
    const match = /^(\d{4})-(\d{2})$/.exec(candidate);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      if (month >= 1 && month <= 12) {
        return { monthStr: `${match[1]}-${match[2]}`, year, month };
      }
    }
    const fb = /^(\d{4})-(\d{2})/.exec(fallbackDate);
    if (fb) {
      return { monthStr: `${fb[1]}-${fb[2]}`, year: Number(fb[1]), month: Number(fb[2]) };
    }
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() + 1;
    return {
      monthStr: `${y}-${String(m).padStart(2, '0')}`,
      year: y,
      month: m,
    };
  }

  async getDashboard(user: AuthUser, query: DashboardQuery = {}): Promise<any> {
    const scope = this.assertRevenueAccess(user);
    const range = this.calc.resolveDashboardRange({
      rangePreset: query.rangePreset,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
    });
    const { monthStr, year, month } = this.resolveMonthYear(query.month, range.endDate);
    const usdInr = await this.calc.getUsdInrRate(
      range.preset === 'overall' ? undefined : range.endDate,
    );

    const ownedClientIds = await this.resolveSalesScopedClientIds(user, scope);

    if (query.clientId && query.clientId > 0 && ownedClientIds !== null) {
      if (!ownedClientIds.includes(query.clientId)) {
        throw new ForbiddenException('Access denied for the requested client');
      }
    }

    if (ownedClientIds !== null && ownedClientIds.length === 0) {
      return this.emptyDashboardResponse(range, monthStr, usdInr, scope);
    }

    const where: string[] = ['1=1'];
    const whereParams: any[] = [];

    if (ownedClientIds !== null) {
      const inSql = ownedClientIds.map(() => '?').join(',');
      where.push(`COALESCE(d.client_id, cl.id) IN (${inSql})`);
      whereParams.push(...ownedClientIds);
    }

    if (query.clientId && query.clientId > 0) {
      where.push(`COALESCE(d.client_id, cl.id) = ?`);
      whereParams.push(query.clientId);
    }

    const currencyFilter = String(query.currency ?? 'ALL').trim().toUpperCase();
    if (currencyFilter === 'USD' || currencyFilter === 'INR') {
      where.push(`UPPER(COALESCE(d.cpl_currency, 'USD')) = ?`);
      whereParams.push(currencyFilter);
    }

    const searchQ = String(query.q ?? '').trim();
    if (searchQ) {
      const like = `%${searchQ}%`;
      where.push(`(c.name LIKE ? OR d.code LIKE ? OR d.client_code LIKE ? OR cl.name LIKE ?)`);
      whereParams.push(like, like, like, like);
    }

    const leadTsExpr = `COALESCE(l.created_at_utc, l.created_at)`;
    const dateParams: any[] = [];
    let leadDateCond = '';
    if (range.preset !== 'overall') {
      leadDateCond = `AND ${leadTsExpr} BETWEEN ? AND ?`;
      dateParams.push(range.startUtc, range.endUtc);
    }

    // 1. Campaign-level breakdown (preserving CPL + Accepted + Manual Allocation)
    const [campRows]: any = await getPool().execute(
      `SELECT
         c.id AS campaign_id,
         c.name AS campaign_name,
         c.active AS campaign_active,
         d.code AS campaign_code,
         d.status AS campaign_status,
         COALESCE(d.client_id, cl.id) AS client_id,
         COALESCE(cl.client_code, d.client_code, '') AS client_code,
         COALESCE(cl.name, '') AS client_name,
         COALESCE(d.cpl, 0) AS cpl,
         COALESCE(d.cpl_currency, 'USD') AS cpl_currency,
         COALESCE(d.total_leads, 0) AS total_leads,
         r.revenue AS manual_allocated,
         r.currency AS manual_allocated_currency,
         SUM(CASE WHEN l.qa_status = 'Qualified' ${leadDateCond} THEN 1 ELSE 0 END) AS approved_count,
         SUM(CASE WHEN l.qa_status = 'Disqualified' ${leadDateCond} THEN 1 ELSE 0 END) AS rejected_count,
         SUM(CASE WHEN l.client_delivery_status = 'Accepted' ${leadDateCond} THEN 1 ELSE 0 END) AS accepted_count
       FROM campaigns c
       INNER JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON (cl.id = d.client_id OR (d.client_id IS NULL AND cl.client_code = d.client_code))
       LEFT JOIN campaign_revenue r ON r.campaign_id = c.id
       LEFT JOIN leads l ON l.campaign_id = c.id
       WHERE ${where.join(' AND ')}
       GROUP BY
         c.id, c.name, c.active, d.code, d.status,
         COALESCE(d.client_id, cl.id),
         COALESCE(cl.client_code, d.client_code, ''),
         COALESCE(cl.name, ''),
         d.cpl, d.cpl_currency, d.total_leads,
         r.revenue, r.currency`,
      [...dateParams, ...dateParams, ...dateParams, ...whereParams],
    );

    let totalAllocatedUsd = 0;
    let totalGeneratedUsd = 0;
    let totalAcceptedUsd = 0;
    let totalAcceptedInr = 0;
    let totalApproved = 0;
    let totalRejected = 0;
    let totalAccepted = 0;

    const currencyTotals = new Map<
      string,
      {
        currency: string;
        allocated: number;
        generated: number;
        accepted_revenue: number;
        accepted_leads: number;
      }
    >();

    const clientAgg = new Map<
      string,
      {
        client_id: number | null;
        client_code: string;
        client_name: string;
        currency: string;
        billable: number;
        approved_rejected: number;
        revenue: number;
        allocated_usd: number;
        generated_usd: number;
        pending_usd: number;
      }
    >();

    const allCampaigns = (campRows as any[]).map((row) => {
      const metrics = this.calc.computeCampaignCplMetrics(
        {
          cpl: Number(row.cpl ?? 0),
          cplCurrency: row.cpl_currency,
          totalLeads: Number(row.total_leads ?? 0),
          approved: Number(row.approved_count ?? 0),
          rejected: Number(row.rejected_count ?? 0),
          accepted: Number(row.accepted_count ?? 0),
          manualAllocated: row.manual_allocated !== null ? Number(row.manual_allocated) : null,
          manualCurrency: row.manual_allocated_currency,
        },
        usdInr,
      );

      totalAllocatedUsd = this.calc.round2(totalAllocatedUsd + metrics.allocated_usd);
      totalGeneratedUsd = this.calc.round2(totalGeneratedUsd + metrics.generated_usd);
      totalAcceptedUsd = this.calc.round2(totalAcceptedUsd + metrics.accepted_revenue_usd);
      totalAcceptedInr = this.calc.round2(totalAcceptedInr + metrics.accepted_revenue_inr);
      totalApproved += metrics.approved_count;
      totalRejected += metrics.rejected_count;
      totalAccepted += metrics.accepted_count;

      const cur = metrics.cpl_currency;
      const curBucket = currencyTotals.get(cur) ?? {
        currency: cur,
        allocated: 0,
        generated: 0,
        accepted_revenue: 0,
        accepted_leads: 0,
      };
      curBucket.allocated = this.calc.round2(curBucket.allocated + metrics.allocated_native);
      curBucket.generated = this.calc.round2(curBucket.generated + metrics.generated_native);
      curBucket.accepted_revenue = this.calc.round2(
        curBucket.accepted_revenue + metrics.accepted_revenue_native,
      );
      curBucket.accepted_leads += metrics.accepted_count;
      currencyTotals.set(cur, curBucket);

      const clientCode = String(row.client_code ?? '');
      const clientName = String(row.client_name ?? '');
      const clientKey = `${clientCode}::${cur}`;
      const cBucket = clientAgg.get(clientKey) ?? {
        client_id: row.client_id ? Number(row.client_id) : null,
        client_code: clientCode,
        client_name: clientName || clientCode || 'Unassigned',
        currency: cur,
        billable: 0,
        approved_rejected: 0,
        revenue: 0,
        allocated_usd: 0,
        generated_usd: 0,
        pending_usd: 0,
      };
      cBucket.billable += metrics.accepted_count;
      cBucket.approved_rejected += metrics.approved_count + metrics.rejected_count;
      cBucket.revenue = this.calc.round2(cBucket.revenue + metrics.accepted_revenue_native);
      cBucket.allocated_usd = this.calc.round2(cBucket.allocated_usd + metrics.allocated_usd);
      cBucket.generated_usd = this.calc.round2(cBucket.generated_usd + metrics.generated_usd);
      cBucket.pending_usd = this.calc.round2(
        Math.max(0, cBucket.allocated_usd - cBucket.generated_usd),
      );
      clientAgg.set(clientKey, cBucket);

      return {
        campaign_id: Number(row.campaign_id),
        campaign_name: String(row.campaign_name ?? ''),
        campaign_code: String(row.campaign_code ?? ''),
        campaign_status: String(row.campaign_status ?? ''),
        client_id: row.client_id ? Number(row.client_id) : null,
        client_code: clientCode,
        client_name: clientName,
        ...metrics,
      };
    });

    const totalPendingUsd = this.calc.round2(Math.max(0, totalAllocatedUsd - totalGeneratedUsd));

    // Primary currency (highest accepted revenue, fallback USD)
    let primaryCurrency = 'USD';
    let primaryValue = 0;
    for (const b of currencyTotals.values()) {
      if (b.accepted_revenue > primaryValue) {
        primaryValue = b.accepted_revenue;
        primaryCurrency = b.currency;
      }
    }

    // Sort & paginate campaigns
    const sortBy = String(query.sortBy ?? 'generated_usd');
    const sortDir = String(query.sortDir ?? 'desc').toLowerCase() === 'asc' ? 1 : -1;
    const allowedSorts = new Set([
      'campaign_name',
      'cpl',
      'total_leads',
      'approved_count',
      'accepted_count',
      'allocated_usd',
      'generated_usd',
      'pending_usd',
      'accepted_revenue_native',
    ]);
    const sortKey = allowedSorts.has(sortBy) ? sortBy : 'generated_usd';
    allCampaigns.sort((a: any, b: any) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return av.localeCompare(bv) * sortDir;
      }
      return ((Number(av) || 0) - (Number(bv) || 0)) * sortDir;
    });

    const page = Math.max(1, Math.trunc(Number(query.page ?? 1) || 1));
    const limit = Math.min(100, Math.max(1, Math.trunc(Number(query.limit ?? 25) || 25)));
    const totalCampaigns = allCampaigns.length;
    const totalPages = Math.max(1, Math.ceil(totalCampaigns / limit));
    const offset = (page - 1) * limit;
    const pagedCampaigns = allCampaigns.slice(offset, offset + limit);

    const clients = Array.from(clientAgg.values()).sort((a, b) => b.generated_usd - a.generated_usd);

    // 2. Daily & Weekly Trends (within date window)
    const trendWhere = [...where];
    const trendParams = [...whereParams];
    if (range.preset !== 'overall') {
      trendWhere.push(`${leadTsExpr} BETWEEN ? AND ?`);
      trendParams.push(range.startUtc, range.endUtc);
    }

    const [dailyRows]: any = await getPool().execute(
      `SELECT
         DATE(${leadTsExpr}) AS dt,
         SUM(CASE WHEN l.qa_status IN ('Qualified', 'Disqualified') THEN 1 ELSE 0 END) AS cpl_leads,
         SUM(CASE WHEN l.qa_status IN ('Qualified', 'Disqualified') THEN
           CASE WHEN UPPER(COALESCE(d.cpl_currency, 'USD')) = 'INR' THEN COALESCE(d.cpl, 0) / ? ELSE COALESCE(d.cpl, 0) END
         ELSE 0 END) AS cpl_revenue_usd,
         SUM(CASE WHEN l.client_delivery_status = 'Accepted' THEN 1 ELSE 0 END) AS accepted_leads,
         SUM(CASE WHEN l.client_delivery_status = 'Accepted' THEN
           CASE WHEN UPPER(COALESCE(d.cpl_currency, 'USD')) = 'INR' THEN COALESCE(d.cpl, 0) / ? ELSE COALESCE(d.cpl, 0) END
         ELSE 0 END) AS accepted_revenue_usd
       FROM leads l
       INNER JOIN campaigns c ON c.id = l.campaign_id
       INNER JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON (cl.id = d.client_id OR (d.client_id IS NULL AND cl.client_code = d.client_code))
       WHERE ${trendWhere.join(' AND ')}
       GROUP BY dt
       ORDER BY dt ASC
       LIMIT 90`,
      [usdInr, usdInr, ...trendParams],
    );

    const dailyTrends = (dailyRows as any[]).map((r) => ({
      date: r.dt instanceof Date ? r.dt.toISOString().slice(0, 10) : String(r.dt ?? ''),
      cpl_leads: Number(r.cpl_leads ?? 0),
      cpl_revenue_usd: this.calc.round2(Number(r.cpl_revenue_usd ?? 0)),
      accepted_leads: Number(r.accepted_leads ?? 0),
      accepted_revenue_usd: this.calc.round2(Number(r.accepted_revenue_usd ?? 0)),
    }));

    // 3. Payroll, Manual Expenses & Agent ROI (Global roles only; confidential for sales-scoped)
    let totalSalaryNetInr = 0;
    let totalIncentivesInr = 0;
    let manualExpensesInr = 0;
    let payrollSummary: any[] = [];
    let agentRoiSummary: any[] = [];

    if (scope === 'global') {
      const [payslipRows]: any = await getPool().execute(
        `SELECT p.user_id, u.full_name, u.job_title, p.salary_data
         FROM hr_payslips p
         JOIN users u ON u.id = p.user_id
         WHERE p.year = ? AND p.month = ?
         ORDER BY u.full_name`,
        [year, month],
      );

      const agentCostMap = new Map<number, number>();
      payrollSummary = (payslipRows as any[]).map((r) => {
        let data: any = {};
        try {
          data = r.salary_data ? JSON.parse(String(r.salary_data)) : {};
        } catch {
          data = {};
        }
        const net = this.calc.round2(Number(data?.net_salary ?? 0));
        const incentives = this.calc.round2(Number(data?.earnings?.incentives ?? 0));
        totalSalaryNetInr = this.calc.round2(totalSalaryNetInr + net);
        totalIncentivesInr = this.calc.round2(totalIncentivesInr + incentives);
        const uid = Number(r.user_id ?? 0);
        if (uid > 0) agentCostMap.set(uid, net);
        return {
          user_id: uid,
          full_name: String(r.full_name ?? ''),
          job_title: String(r.job_title ?? ''),
          net_inr: net,
          incentives_inr: incentives,
          total_inr: net,
        };
      });

      const expWhere =
        range.preset === 'overall' ? '1=1' : 'expense_date BETWEEN ? AND ?';
      const expParams =
        range.preset === 'overall' ? [] : [range.startDate, range.endDate];
      const [expRows]: any = await getPool().execute(
        `SELECT amount, currency FROM revenue_manual_expenses WHERE ${expWhere}`,
        expParams,
      );
      for (const e of expRows as any[]) {
        manualExpensesInr = this.calc.round2(
          manualExpensesInr +
            this.calc.toInr(Number(e.amount ?? 0), e.currency ?? 'INR', usdInr),
        );
      }

      const agentLeadWhere = [`l.client_delivery_status = 'Accepted'`];
      const agentLeadParams: any[] = [];
      if (range.preset !== 'overall') {
        agentLeadWhere.push(`${leadTsExpr} BETWEEN ? AND ?`);
        agentLeadParams.push(range.startUtc, range.endUtc);
      }
      const [agentRows]: any = await getPool().execute(
        `SELECT
           l.agent_id,
           COALESCE(l.agent_name, '') AS agent_name,
           COALESCE(d.cpl_currency, 'USD') AS currency,
           COUNT(l.id) AS billable,
           SUM(COALESCE(d.cpl, 0)) AS revenue
         FROM leads l
         LEFT JOIN campaign_details d ON d.campaign_id = l.campaign_id
         WHERE ${agentLeadWhere.join(' AND ')}
         GROUP BY l.agent_id, agent_name, currency`,
        agentLeadParams,
      );

      const agentAgg = new Map<number, any>();
      for (const r of agentRows as any[]) {
        const aid = Number(r.agent_id ?? 0);
        if (aid <= 0) continue;
        const entry = agentAgg.get(aid) ?? {
          agent_id: aid,
          agent_name: String(r.agent_name ?? ''),
          billable: 0,
          revenue_inr: 0,
          cost_inr: agentCostMap.get(aid) ?? 0,
          roi_x: null as number | null,
        };
        entry.billable += Number(r.billable ?? 0);
        entry.revenue_inr = this.calc.round2(
          entry.revenue_inr + this.calc.toInr(Number(r.revenue ?? 0), r.currency, usdInr),
        );
        agentAgg.set(aid, entry);
      }
      agentRoiSummary = Array.from(agentAgg.values())
        .map((a) => ({
          ...a,
          roi_x: a.cost_inr > 0 ? this.calc.round2(a.revenue_inr / a.cost_inr) : null,
        }))
        .sort((a, b) => b.revenue_inr - a.revenue_inr)
        .slice(0, 12);
    }

    const totalPayrollCost = totalSalaryNetInr;
    const roiOverallX =
      scope === 'global' && totalPayrollCost > 0
        ? this.calc.round2(totalAcceptedInr / totalPayrollCost)
        : null;
    const roiOverallPct =
      scope === 'global' && totalPayrollCost > 0
        ? this.calc.round2(((totalAcceptedInr - totalPayrollCost) / totalPayrollCost) * 100)
        : null;

    return {
      scope,
      range: {
        preset: range.preset,
        label: range.label,
        start_date: range.startDate,
        end_date: range.endDate,
        timezone: range.timezone,
      },
      month: monthStr,
      fx_usd_inr: usdInr,
      totals: {
        allocated_usd: totalAllocatedUsd,
        generated_usd: totalGeneratedUsd,
        pending_usd: totalPendingUsd,
        accepted_revenue_usd: totalAcceptedUsd,
        accepted_revenue_inr: totalAcceptedInr,
        primary_currency: primaryCurrency,
        primary_value: this.calc.round2(primaryValue),
        total_approved: totalApproved,
        total_rejected: totalRejected,
        total_accepted: totalAccepted,
        total_salary_net_inr: totalSalaryNetInr,
        total_incentives_inr: totalIncentivesInr,
        manual_expenses_inr: manualExpensesInr,
        roi_overall_x: roiOverallX,
        roi_overall_pct: roiOverallPct,
      },
      currency_breakdown: Array.from(currencyTotals.values()),
      trends: {
        daily: dailyTrends,
      },
      clients,
      campaigns: pagedCampaigns,
      campaigns_pagination: {
        page,
        limit,
        total: totalCampaigns,
        total_pages: totalPages,
      },
      payroll_summary: payrollSummary.slice(0, 20),
      agent_roi_summary: agentRoiSummary,
    };
  }

  private emptyDashboardResponse(
    range: ReturnType<RevenueCalculationService['resolveDashboardRange']>,
    monthStr: string,
    usdInr: number,
    scope: RevenueScope,
  ) {
    return {
      scope,
      range: {
        preset: range.preset,
        label: range.label,
        start_date: range.startDate,
        end_date: range.endDate,
        timezone: range.timezone,
      },
      month: monthStr,
      fx_usd_inr: usdInr,
      totals: {
        allocated_usd: 0,
        generated_usd: 0,
        pending_usd: 0,
        accepted_revenue_usd: 0,
        accepted_revenue_inr: 0,
        primary_currency: 'USD',
        primary_value: 0,
        total_approved: 0,
        total_rejected: 0,
        total_accepted: 0,
        total_salary_net_inr: 0,
        total_incentives_inr: 0,
        manual_expenses_inr: 0,
        roi_overall_x: null,
        roi_overall_pct: null,
      },
      currency_breakdown: [],
      trends: { daily: [] },
      clients: [],
      campaigns: [],
      campaigns_pagination: { page: 1, limit: 25, total: 0, total_pages: 1 },
      payroll_summary: [],
      agent_roi_summary: [],
    };
  }

  /**
   * Read-only port of modules/revenue/agent-roi.php.
   */
  async getAgentRoi(user: AuthUser, query: AgentRoiQuery = {}): Promise<any> {
    this.assertAgentRoiAccess(user);

    const nyNow = this.calc.resolveDashboardRange({ rangePreset: 'this_month' });
    const { monthStr, year, month } = this.resolveMonthYear(query.month, nyNow.endDate);
    const lastDayNum = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = `${monthStr}-01`;
    const endDate = `${monthStr}-${String(lastDayNum).padStart(2, '0')}`;
    const startUtc = this.calc.businessLocalToUtcString(startDate, 0, 0, 0);
    const endUtc = this.calc.businessLocalToUtcString(endDate, 23, 59, 59);
    const usdInr = await this.calc.getUsdInrRate(endDate);

    const [payslipRows]: any = await getPool().execute(
      `SELECT p.user_id, u.full_name, p.salary_data
       FROM hr_payslips p
       JOIN users u ON u.id = p.user_id
       WHERE p.year = ? AND p.month = ?`,
      [year, month],
    );

    const payrollByUser = new Map<
      number,
      { full_name: string; net_inr: number; incentives_inr: number; cost_inr: number }
    >();
    for (const r of payslipRows as any[]) {
      let data: any = {};
      try {
        data = r.salary_data ? JSON.parse(String(r.salary_data)) : {};
      } catch {
        data = {};
      }
      const net = this.calc.round2(Number(data?.net_salary ?? 0));
      const incentives = this.calc.round2(Number(data?.earnings?.incentives ?? 0));
      const uid = Number(r.user_id ?? 0);
      if (uid > 0) {
        payrollByUser.set(uid, {
          full_name: String(r.full_name ?? ''),
          net_inr: net,
          incentives_inr: incentives,
          cost_inr: net,
        });
      }
    }

    const leadTsExpr = `COALESCE(l.created_at_utc, l.created_at)`;
    const where = [`l.client_delivery_status = 'Accepted'`, `${leadTsExpr} BETWEEN ? AND ?`];
    const params: any[] = [startUtc, endUtc];
    if (query.agentId && query.agentId > 0) {
      where.push(`l.agent_id = ?`);
      params.push(query.agentId);
    }

    const [agentRows]: any = await getPool().execute(
      `SELECT
         l.agent_id,
         COALESCE(l.agent_name, '') AS agent_name,
         COALESCE(d.cpl_currency, 'USD') AS currency,
         COUNT(l.id) AS billable,
         SUM(COALESCE(d.cpl, 0)) AS revenue
       FROM leads l
       LEFT JOIN campaign_details d ON d.campaign_id = l.campaign_id
       WHERE ${where.join(' AND ')}
       GROUP BY l.agent_id, agent_name, currency
       ORDER BY revenue DESC`,
      params,
    );

    const agg = new Map<number, any>();
    for (const r of agentRows as any[]) {
      const aid = Number(r.agent_id ?? 0);
      if (aid <= 0) continue;
      const pay = payrollByUser.get(aid);
      const entry = agg.get(aid) ?? {
        agent_id: aid,
        agent_name: String(r.agent_name ?? pay?.full_name ?? ''),
        billable: 0,
        usd: 0,
        inr: 0,
        inr_from_usd: 0,
        revenue_inr: 0,
        net_inr: pay?.net_inr ?? 0,
        incentives_inr: pay?.incentives_inr ?? 0,
        cost_inr: pay?.cost_inr ?? 0,
      };
      entry.billable += Number(r.billable ?? 0);
      const cur = this.calc.normalizeCurrency(r.currency);
      const rev = Number(r.revenue ?? 0);
      if (cur === 'USD') {
        entry.usd = this.calc.round2(entry.usd + rev);
        entry.inr_from_usd = this.calc.round2(entry.inr_from_usd + rev * usdInr);
      } else if (cur === 'INR') {
        entry.inr = this.calc.round2(entry.inr + rev);
      }
      entry.revenue_inr = this.calc.round2(entry.inr + entry.inr_from_usd);
      agg.set(aid, entry);
    }

    const items = Array.from(agg.values())
      .map((r) => ({
        ...r,
        roi_x: r.cost_inr > 0 ? this.calc.round2(r.revenue_inr / r.cost_inr) : null,
      }))
      .sort((a, b) => b.revenue_inr - a.revenue_inr);

    return {
      month: monthStr,
      fx_usd_inr: usdInr,
      items,
    };
  }

  /**
   * Read-only port of modules/vendors/vendor-revenue.php.
   */
  async getVendorRevenue(user: AuthUser, query: VendorRevenueQuery = {}): Promise<any> {
    const { isGlobal, vendorId: scopedVendorId } = this.assertVendorRevenueAccess(
      user,
      query.vendorId,
    );

    let vendorId = scopedVendorId;
    const [vendorOptions]: any = isGlobal
      ? await getPool().execute(`SELECT id, vendor_code, name FROM vendors ORDER BY name ASC`)
      : await getPool().execute(`SELECT id, vendor_code, name FROM vendors WHERE id = ?`, [
          vendorId,
        ]);

    if (isGlobal && vendorId <= 0 && (vendorOptions as any[]).length > 0) {
      vendorId = Number((vendorOptions as any[])[0].id);
    }

    const usdInr = await this.calc.getUsdInrRate();
    if (vendorId <= 0) {
      return {
        vendor_id: 0,
        vendor_name: null,
        billable_status: 'Accepted',
        fx_usd_inr: usdInr,
        total_billable: 0,
        total_revenue: 0,
        total_revenue_usd: 0,
        campaigns: [],
        daily: [],
        weekly: [],
        vendor_options: vendorOptions,
      };
    }

    const [campRows]: any = await getPool().execute(
      `SELECT c.id, c.name, d.code, m.vendor_cpl, m.vendor_cpl_currency
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       JOIN vendor_campaign_map m ON m.campaign_id = c.id
       WHERE m.vendor_id = ?
       ORDER BY c.name`,
      [vendorId],
    );

    const dateWhere: string[] = [];
    const dateParams: any[] = [];
    if (query.dateFrom) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)) {
        throw new BadRequestException('Invalid date_from format');
      }
      dateWhere.push(`COALESCE(l.created_at_utc, l.created_at) >= ?`);
      dateParams.push(this.calc.businessLocalToUtcString(query.dateFrom, 0, 0, 0));
    }
    if (query.dateTo) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(query.dateTo)) {
        throw new BadRequestException('Invalid date_to format');
      }
      dateWhere.push(`COALESCE(l.created_at_utc, l.created_at) <= ?`);
      dateParams.push(this.calc.businessLocalToUtcString(query.dateTo, 23, 59, 59));
    }
    const dateSql = dateWhere.length > 0 ? `AND ${dateWhere.join(' AND ')}` : '';

    let totalBillable = 0;
    let totalRevenue = 0;
    let totalRevenueUsd = 0;

    const campaigns = await Promise.all(
      (campRows as any[]).map(async (c) => {
        const cid = Number(c.id);
        const [[cntRow]]: any = await getPool().execute(
          `SELECT COUNT(*) AS cnt
           FROM leads l
           WHERE l.campaign_id = ? AND l.vendor_id = ? AND l.client_delivery_status = 'Accepted' ${dateSql}`,
          [cid, vendorId, ...dateParams],
        );
        const approved = Number(cntRow?.cnt ?? 0);
        const cpl = Number(c.vendor_cpl ?? 0);
        const cur = this.calc.normalizeCurrency(c.vendor_cpl_currency);
        const rev = this.calc.round2(approved * cpl);
        const revUsd = this.calc.toUsd(rev, cur, usdInr);
        totalBillable += approved;
        totalRevenue = this.calc.round2(totalRevenue + rev);
        totalRevenueUsd = this.calc.round2(totalRevenueUsd + revUsd);
        return {
          campaign_id: cid,
          campaign_name: String(c.name ?? ''),
          campaign_code: String(c.code ?? ''),
          approved,
          vendor_cpl: this.calc.round2(cpl),
          currency: cur,
          revenue: rev,
          revenue_usd: revUsd,
        };
      }),
    );

    const [dailyRows]: any = await getPool().execute(
      `SELECT
         DATE(COALESCE(l.created_at_utc, l.created_at)) AS dt,
         COUNT(*) AS leads,
         SUM(COALESCE(m.vendor_cpl, 0)) AS revenue
       FROM leads l
       JOIN vendor_campaign_map m ON m.campaign_id = l.campaign_id AND m.vendor_id = l.vendor_id
       WHERE l.vendor_id = ? AND l.client_delivery_status = 'Accepted' ${dateSql}
       GROUP BY dt
       ORDER BY dt`,
      [vendorId, ...dateParams],
    );

    const [weeklyRows]: any = await getPool().execute(
      `SELECT
         YEARWEEK(COALESCE(l.created_at_utc, l.created_at), 1) AS yw,
         MIN(DATE(COALESCE(l.created_at_utc, l.created_at))) AS week_start,
         COUNT(*) AS leads,
         SUM(COALESCE(m.vendor_cpl, 0)) AS revenue
       FROM leads l
       JOIN vendor_campaign_map m ON m.campaign_id = l.campaign_id AND m.vendor_id = l.vendor_id
       WHERE l.vendor_id = ? AND l.client_delivery_status = 'Accepted' ${dateSql}
       GROUP BY yw
       ORDER BY yw`,
      [vendorId, ...dateParams],
    );

    const matchedVendor = (vendorOptions as any[]).find((v) => Number(v.id) === vendorId);

    return {
      vendor_id: vendorId,
      vendor_name: matchedVendor ? String(matchedVendor.name) : null,
      billable_status: 'Accepted',
      fx_usd_inr: usdInr,
      total_billable: totalBillable,
      total_revenue: totalRevenue,
      total_revenue_usd: totalRevenueUsd,
      campaigns,
      daily: (dailyRows as any[]).map((r) => ({
        date: r.dt instanceof Date ? r.dt.toISOString().slice(0, 10) : String(r.dt ?? ''),
        leads: Number(r.leads ?? 0),
        revenue: this.calc.round2(Number(r.revenue ?? 0)),
      })),
      weekly: (weeklyRows as any[]).map((r) => ({
        week_start:
          r.week_start instanceof Date
            ? r.week_start.toISOString().slice(0, 10)
            : String(r.week_start ?? r.yw ?? ''),
        leads: Number(r.leads ?? 0),
        revenue: this.calc.round2(Number(r.revenue ?? 0)),
      })),
      vendor_options: vendorOptions,
    };
  }
}
