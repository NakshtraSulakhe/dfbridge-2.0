import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

const DISBURSE_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'finance',
]);

@Injectable()
export class IncentiveDisbursementService {
  private assertCanDisburse(user: AuthUser) {
    if (!DISBURSE_ROLES.has(normalizeRole(user.role))) {
      throw new ForbiddenException('Insufficient permissions to record incentive disbursement');
    }
  }

  async disbursePayouts(
    user: AuthUser,
    input: { payoutIds: number[]; paymentReference: string; paymentMethod?: 'bank_transfer' | 'upi' },
  ): Promise<any> {
    this.assertCanDisburse(user);
    if (!input.payoutIds || input.payoutIds.length === 0) {
      throw new BadRequestException('No payout IDs provided');
    }
    const ref = (input.paymentReference || '').trim();
    if (!ref) {
      throw new BadRequestException('payment_reference is required');
    }

    const method = input.paymentMethod ?? 'bank_transfer';
    const results: Array<{ payout_id: number; status: 'paid' | 'failed'; reason?: string }> = [];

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
          if (row.approval_status !== 'approved') {
            throw new Error(`Payout must be approved before disbursement (current: ${row.approval_status})`);
          }
          if (row.payment_status === 'paid') {
            throw new Error('Payout is already marked paid');
          }

          const [[cntRow]]: any = await conn.execute(
            `SELECT COUNT(*) AS cnt FROM incentive_payment_attempts WHERE payout_id = ?`,
            [payoutId],
          );
          const attemptNumber = Number(cntRow?.cnt ?? 0) + 1;
          const idempotencyKey = `manual_${payoutId}_${attemptNumber}_${crypto.randomBytes(4).toString('hex')}`;

          await conn.execute(
            `INSERT INTO incentive_payment_attempts
               (payout_id, attempt_number, provider, idempotency_key, provider_reference, amount, payment_method, attempt_status, initiated_at, completed_at)
             VALUES (?, ?, 'manual_reconciliation', ?, ?, ?, ?, 'success', NOW(), NOW())`,
            [payoutId, attemptNumber, idempotencyKey, ref, Number(row.total_incentive), method],
          );

          await conn.execute(
            `UPDATE daily_incentive_payouts
             SET payment_status = 'paid', payment_method = ?, updated_at = NOW()
             WHERE id = ? LIMIT 1`,
            [method, payoutId],
          );

          await conn.execute(
            `INSERT INTO incentive_payout_events (payout_id, event_type, event_source, event_data, created_at)
             VALUES (?, 'paid', 'api_v1_disburse', ?, NOW())`,
            [payoutId, JSON.stringify({ payment_reference: ref, payment_method: method, actor_id: user.id })],
          );
        });
        results.push({ payout_id: payoutId, status: 'paid' });
      } catch (err: any) {
        results.push({ payout_id: payoutId, status: 'failed', reason: err?.message || 'Disbursement failed' });
      }
    }

    const paidCount = results.filter((r) => r.status === 'paid').length;
    return {
      total_requested: input.payoutIds.length,
      paid_count: paidCount,
      failed_count: input.payoutIds.length - paidCount,
      results,
    };
  }
}
