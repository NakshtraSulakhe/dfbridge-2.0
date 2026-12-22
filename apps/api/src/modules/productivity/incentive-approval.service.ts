import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { withTransaction } from '@dfbridge/database';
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
export class IncentiveApprovalService {
  private assertCanApprove(user: AuthUser) {
    if (!APPROVER_ROLES.has(normalizeRole(user.role))) {
      throw new ForbiddenException('Insufficient permissions to approve or reject incentives');
    }
  }

  async processApprovals(
    user: AuthUser,
    input: { payoutIds: number[]; action: 'approve' | 'reject'; remarks?: string },
  ): Promise<any> {
    this.assertCanApprove(user);
    if (!input.payoutIds || input.payoutIds.length === 0) {
      throw new BadRequestException('No payout IDs provided for approval/rejection');
    }

    const nextStatus = input.action === 'approve' ? 'approved' : 'rejected';
    const remarks = (input.remarks ?? '').trim();
    const results: Array<{ payout_id: number; status: 'success' | 'failed'; reason?: string }> = [];

    for (const payoutId of input.payoutIds) {
      try {
        await withTransaction(async (conn) => {
          const [rows]: any = await conn.execute(
            `SELECT id, agent_id, approval_status, payment_status, total_incentive
             FROM daily_incentive_payouts
             WHERE id = ? LIMIT 1 FOR UPDATE`,
            [payoutId],
          );
          const row = rows[0];
          if (!row) {
            throw new Error('Payout record not found');
          }
          if (Number(row.agent_id) === Number(user.id)) {
            throw new Error('Self-approval or self-rejection is not permitted');
          }
          if (row.approval_status !== 'pending_approval') {
            throw new Error(`Invalid transition from ${row.approval_status}`);
          }

          await conn.execute(
            `UPDATE daily_incentive_payouts
             SET approval_status = ?, approved_by = ?, approved_at = NOW(), updated_at = NOW()
             WHERE id = ? LIMIT 1`,
            [nextStatus, user.id, payoutId],
          );

          await conn.execute(
            `INSERT INTO incentive_payout_approvals (payout_id, manager_id, approval_action, reason, approved_at, rejected_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())`,
            [
              payoutId,
              user.id,
              input.action,
              remarks || null,
              input.action === 'approve' ? new Date() : null,
              input.action === 'reject' ? new Date() : null,
            ],
          );

          await conn.execute(
            `INSERT INTO incentive_payout_events (payout_id, event_type, event_source, event_data, created_at)
             VALUES (?, ?, 'api_v1_approve', ?, NOW())`,
            [
              payoutId,
              input.action === 'approve' ? 'approved' : 'rejected',
              JSON.stringify({ manager_id: user.id, previous_status: row.approval_status, new_status: nextStatus, remarks }),
            ],
          );
        });
        results.push({ payout_id: payoutId, status: 'success' });
      } catch (err: any) {
        results.push({ payout_id: payoutId, status: 'failed', reason: err?.message || 'Approval failed' });
      }
    }

    const successfulCount = results.filter((r) => r.status === 'success').length;
    return {
      total_requested: input.payoutIds.length,
      successful_count: successfulCount,
      failed_count: input.payoutIds.length - successfulCount,
      results,
    };
  }
}
