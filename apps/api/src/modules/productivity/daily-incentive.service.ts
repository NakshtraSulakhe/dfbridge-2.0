import { Injectable } from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { ProductivityService } from './productivity.service';

const PRESENT_STATUSES = new Set(['full day', 'present', 'half day', 'in progress']);

@Injectable()
export class DailyIncentiveService {
  constructor(private readonly productivityService: ProductivityService) {}

  async calculateAgentDaily(
    user: AuthUser,
    employeeId: number,
    date: string,
    config?: { baseAmount?: number; baseThresholdPct?: number; escalationMode?: 'disqualify' | 'partial' },
  ): Promise<any> {
    this.productivityService.assertEmployeeScope(user, employeeId);

    const baseAmount = config?.baseAmount ?? 500;
    const baseThresholdPct = config?.baseThresholdPct ?? 100;
    const escMode = config?.escalationMode ?? 'disqualify';

    const [[userRow]]: any = await getPool().execute(
      `SELECT id, full_name, role FROM users WHERE id = ? LIMIT 1`,
      [employeeId],
    );

    const [yearStr, monthStr] = date.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    const [[targetRow]]: any = await getPool().execute(
      `SELECT daily_target FROM productivity_targets WHERE agent_id = ? AND year = ? AND month = ? ORDER BY id DESC LIMIT 1`,
      [employeeId, year, month],
    );
    const dailyTarget = Number(targetRow?.daily_target ?? 0);

    const period = await this.productivityService.computeAgentPeriodPoints(user, employeeId, date, date);
    const achievedPoints = Number(period.points ?? 0);

    const [[attRow]]: any = await getPool().execute(
      `SELECT status FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1`,
      [employeeId, date],
    );
    const attendanceStatus = attRow?.status ? String(attRow.status) : 'Not Recorded';
    const isPresent = PRESENT_STATUSES.has(attendanceStatus.trim().toLowerCase());

    const [[escRow]]: any = await getPool().execute(
      `SELECT id FROM funneltrack_escalations WHERE user_id = ? AND active = 1 AND start_date <= ? AND end_date >= ? LIMIT 1`,
      [employeeId, date, date],
    );
    const hasEscalation = Boolean(escRow);

    const thresholdPoints = (baseThresholdPct / 100.0) * dailyTarget;
    let baseIncentive = 0;
    const slabIncentive = 0;
    let totalIncentive = 0;

    if (dailyTarget > 0 && achievedPoints + 1e-9 >= thresholdPoints) {
      baseIncentive = baseAmount;
      totalIncentive = baseIncentive + slabIncentive;
    }

    if (hasEscalation && totalIncentive > 0 && escMode === 'disqualify') {
      baseIncentive = 0;
      totalIncentive = 0;
    }

    let eligibilityStatus: 'eligible' | 'ineligible' = 'eligible';
    let eligibilityReason = 'Target achieved and compliance verified';

    if (dailyTarget <= 0) {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'No daily target points allocated for this agent';
      totalIncentive = 0;
    } else if (!isPresent) {
      eligibilityStatus = 'ineligible';
      eligibilityReason = `Agent not marked present in attendance on ${date} (Status: ${attendanceStatus})`;
      totalIncentive = 0;
    } else if (achievedPoints + 1e-9 < thresholdPoints) {
      eligibilityStatus = 'ineligible';
      const pct = dailyTarget > 0 ? Math.round((achievedPoints / dailyTarget) * 1000) / 10 : 0;
      eligibilityReason = `Daily points below threshold (${pct}% vs ${baseThresholdPct}% required)`;
      totalIncentive = 0;
    } else if (hasEscalation && escMode === 'disqualify') {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'Active QA escalation blocks daily incentive';
      totalIncentive = 0;
    } else if (totalIncentive <= 0) {
      eligibilityStatus = 'ineligible';
      eligibilityReason = 'Calculated incentive is zero';
    }

    const completionPct = dailyTarget > 0 ? Math.round((achievedPoints / dailyTarget) * 1000) / 10 : 0.0;

    return {
      agent_id: employeeId,
      agent_name: userRow?.full_name ?? '',
      role: userRow?.role ?? '',
      work_date: date,
      target_points: dailyTarget,
      achieved_points: achievedPoints,
      completion_pct: completionPct,
      points_breakdown: period.breakdown,
      qualified_leads_count: period.qualified,
      base_incentive: baseIncentive,
      slab_incentive: slabIncentive,
      total_incentive: totalIncentive,
      attendance_status: attendanceStatus,
      is_present: isPresent,
      has_escalation: hasEscalation,
      eligibility_status: eligibilityStatus,
      eligibility_reason: eligibilityReason,
    };
  }
}
