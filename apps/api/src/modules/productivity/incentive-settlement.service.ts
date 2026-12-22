import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { DailyIncentiveService } from './daily-incentive.service';

const SETTLEMENT_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'hr',
  'finance',
]);

@Injectable()
export class IncentiveSettlementService {
  constructor(private readonly dailyIncentiveService: DailyIncentiveService) {}

  private assertCanManageSettlement(user: AuthUser) {
    if (!SETTLEMENT_ROLES.has(normalizeRole(user.role))) {
      throw new ForbiddenException('Insufficient permissions to manage incentive settlement');
    }
  }

  async settleWorkDate(
    user: AuthUser,
    input: { workDate: string; mode?: 'finalize' | 'dry_run' | 'recalculate_unpaid'; agentIds?: number[] },
  ): Promise<any> {
    this.assertCanManageSettlement(user);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workDate)) {
      throw new BadRequestException('Invalid work_date format. Expected YYYY-MM-DD.');
    }

    const mode = input.mode ?? 'finalize';
    const agentIds = input.agentIds ?? [];
    const results: Array<{ agent_id: number; status: 'created' | 'skipped' | 'dry_run'; payout_id?: number; total_incentive: number }> = [];

    for (const agentId of agentIds) {
      const calc = await this.dailyIncentiveService.calculateAgentDaily(user, agentId, input.workDate);
      if (mode === 'dry_run') {
        results.push({ agent_id: agentId, status: 'dry_run', total_incentive: calc.total_incentive });
        continue;
      }

      const outcome = await withTransaction(async (conn) => {
        const [existing]: any = await conn.execute(
          `SELECT id, approval_status, payment_status FROM daily_incentive_payouts WHERE agent_id = ? AND work_date = ? LIMIT 1 FOR UPDATE`,
          [agentId, input.workDate],
        );
        if (existing.length > 0) {
          return { agent_id: agentId, status: 'skipped' as const, payout_id: Number(existing[0].id), total_incentive: calc.total_incentive };
        }

        const [ins]: any = await conn.execute(
          `INSERT INTO daily_incentive_payouts
             (agent_id, work_date, target_points, achieved_points, qualified_leads_count, disqualified_leads_count,
              base_incentive, slab_incentive, total_incentive, eligibility_status, eligibility_reason,
              approval_status, payment_status, payment_method, calculation_version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'pending_approval', 'unpaid', 'bank_transfer', 'v1', NOW(), NOW())`,
          [
            agentId,
            input.workDate,
            calc.target_points,
            calc.achieved_points,
            calc.qualified_leads_count,
            calc.base_incentive,
            calc.slab_incentive,
            calc.total_incentive,
            calc.eligibility_status,
            calc.eligibility_reason,
          ],
        );
        const payoutId = Number(ins.insertId);

        await conn.execute(
          `INSERT INTO incentive_payout_events (payout_id, event_type, event_source, event_data, created_at)
           VALUES (?, 'settled', 'api_v1_settle', ?, NOW())`,
          [payoutId, JSON.stringify({ work_date: input.workDate, mode, settled_by: user.id })],
        );

        return { agent_id: agentId, status: 'created' as const, payout_id: payoutId, total_incentive: calc.total_incentive };
      });
      results.push(outcome);
    }

    return {
      work_date: input.workDate,
      mode,
      processed_count: results.length,
      results,
    };
  }
}
