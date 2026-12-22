import { BadRequestException, Injectable } from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { ProductivityService } from './productivity.service';

export interface MonthlyIncentiveSlab {
  min_pct: number;
  amount: number;
}

export interface MonthlyIncentiveConfig {
  slabs?: MonthlyIncentiveSlab[];
  above_pct?: number;
  step_pct?: number;
  step_amount?: number;
  escalationMode?: 'disqualify' | 'partial';
}

@Injectable()
export class MonthlyIncentiveService {
  constructor(private readonly productivityService: ProductivityService) {}

  computeSlabIncentive(productivityPct: number, cfg?: MonthlyIncentiveConfig): number {
    const slabs = [...(cfg?.slabs ?? [])].sort((a, b) => a.min_pct - b.min_pct);
    let best = 0;
    for (const s of slabs) {
      if (productivityPct + 1e-9 >= s.min_pct) {
        best = Math.max(best, Math.trunc(s.amount));
      }
    }
    const abovePct = cfg?.above_pct ?? 300;
    const stepPct = cfg?.step_pct ?? 25;
    const stepAmt = cfg?.step_amount ?? 0;
    if (stepPct > 0 && stepAmt > 0 && productivityPct > abovePct) {
      const extraSteps = Math.floor((productivityPct - abovePct) / stepPct);
      if (extraSteps > 0) {
        best += extraSteps * stepAmt;
      }
    }
    return best;
  }

  async calculateAgentMonthly(
    user: AuthUser,
    employeeId: number,
    monthStr: string,
    cfg?: MonthlyIncentiveConfig,
  ): Promise<any> {
    this.productivityService.assertEmployeeScope(user, employeeId);
    if (!/^\d{4}-\d{2}$/.test(monthStr)) {
      throw new BadRequestException('Invalid month format (expected YYYY-MM)');
    }

    const [yearStr, mmStr] = monthStr.split('-');
    const year = Number(yearStr);
    const month = Number(mmStr);
    if (month < 1 || month > 12) {
      throw new BadRequestException('Month must be between 01 and 12');
    }

    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dateFrom = `${monthStr}-01`;
    const dateTo = `${monthStr}-${String(lastDay).padStart(2, '0')}`;

    const [[userRow]]: any = await getPool().execute(
      `SELECT id, full_name, role FROM users WHERE id = ? LIMIT 1`,
      [employeeId],
    );

    const [[targetRow]]: any = await getPool().execute(
      `SELECT monthly_target, working_days FROM productivity_targets WHERE agent_id = ? AND year = ? AND month = ? ORDER BY id DESC LIMIT 1`,
      [employeeId, year, month],
    );
    const monthlyTarget = Number(targetRow?.monthly_target ?? 0);
    const workingDays = Number(targetRow?.working_days ?? 0);

    const period = await this.productivityService.computeAgentPeriodPoints(user, employeeId, dateFrom, dateTo);
    const achievedPoints = Number(period.points ?? 0);
    const productivityPct =
      monthlyTarget > 0 ? Math.round((achievedPoints / monthlyTarget) * 1000) / 10 : 0.0;

    const [[escRow]]: any = await getPool().execute(
      `SELECT id FROM funneltrack_escalations
       WHERE user_id = ? AND active = 1 AND start_date <= ? AND (end_date IS NULL OR end_date >= ?)
       LIMIT 1`,
      [employeeId, dateTo, dateFrom],
    );
    const hasEscalation = Boolean(escRow);

    let totalIncentive = monthlyTarget > 0 ? this.computeSlabIncentive(productivityPct, cfg) : 0;
    const escMode = cfg?.escalationMode ?? 'disqualify';
    if (hasEscalation && totalIncentive > 0 && escMode === 'disqualify') {
      totalIncentive = 0;
    }

    let eligibilityStatus: 'eligible' | 'ineligible' = 'eligible';
    let eligibilityReason = 'Monthly target and compliance verified';

    if (monthlyTarget <= 0) {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'No monthly target points allocated for this agent';
      totalIncentive = 0;
    } else if (hasEscalation && escMode === 'disqualify') {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'Active QA escalation blocks monthly incentive';
      totalIncentive = 0;
    } else if (totalIncentive <= 0) {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'Calculated monthly incentive is zero';
    }

    return {
      agent_id: employeeId,
      agent_name: userRow?.full_name ?? '',
      role: userRow?.role ?? '',
      month: monthStr,
      target_points: monthlyTarget,
      working_days: workingDays,
      achieved_points: achievedPoints,
      completion_pct: productivityPct,
      points_breakdown: period.breakdown,
      qualified_leads_count: period.qualified,
      total_incentive: totalIncentive,
      has_escalation: hasEscalation,
      eligibility_status: eligibilityStatus,
      eligibility_reason: eligibilityReason,
    };
  }
}
