import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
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
export class IncentiveReportsService {
  private canApprove(user: AuthUser): boolean {
    return APPROVER_ROLES.has(normalizeRole(user.role));
  }

  private maskAccount(acc: string): string {
    const clean = acc.trim();
    if (clean.length <= 4) return '****';
    return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
  }

  private maskUpi(upi: string): string {
    const [local, domain] = upi.trim().split('@');
    if (!domain) return '****';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
  }

  async getMonthlyPayrollReconciliation(user: AuthUser, monthStr: string): Promise<any> {
    if (!this.canApprove(user)) {
      throw new ForbiddenException('Insufficient permissions to view incentive reconciliation reports');
    }
    if (!/^\d{4}-\d{2}$/.test(monthStr)) {
      throw new BadRequestException('Invalid month format. Expected YYYY-MM.');
    }

    const [yearStr, mmStr] = monthStr.split('-');
    const year = Number(yearStr);
    const month = Number(mmStr);
    if (month < 1 || month > 12) {
      throw new BadRequestException('Month must be between 01 and 12.');
    }
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dateFrom = `${monthStr}-01`;
    const dateTo = `${monthStr}-${String(lastDay).padStart(2, '0')}`;

    const [rows] = await getPool().execute(
      `SELECT
         p.agent_id,
         u.full_name AS agent_name,
         u.employee_id,
         u.department,
         COUNT(*) AS settled_days_count,
         SUM(CASE WHEN p.payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_days_count,
         COALESCE(SUM(p.total_incentive), 0.00) AS total_settled_incentives,
         COALESCE(SUM(CASE WHEN p.payment_status = 'paid' THEN p.total_incentive ELSE 0.00 END), 0.00) AS daily_disbursed_total,
         COALESCE(SUM(CASE WHEN p.payment_status IN ('queued','processing') THEN p.total_incentive ELSE 0.00 END), 0.00) AS daily_processing_total,
         COALESCE(SUM(CASE WHEN p.payment_status != 'paid' AND p.approval_status = 'approved' THEN p.total_incentive ELSE 0.00 END), 0.00) AS approved_unpaid_total,
         COALESCE(SUM(CASE WHEN p.approval_status = 'pending_approval' THEN p.total_incentive ELSE 0.00 END), 0.00) AS pending_approval_total
       FROM daily_incentive_payouts p
       INNER JOIN users u ON u.id = p.agent_id
       WHERE p.work_date BETWEEN ? AND ?
       GROUP BY p.agent_id, u.full_name, u.employee_id, u.department
       ORDER BY u.full_name ASC`,
      [dateFrom, dateTo],
    );

    return {
      month: monthStr,
      agents: (rows as any[]).map((r) => ({
        agent_id: Number(r.agent_id),
        agent_name: r.agent_name,
        employee_id: r.employee_id,
        department: r.department,
        settled_days_count: Number(r.settled_days_count ?? 0),
        paid_days_count: Number(r.paid_days_count ?? 0),
        total_settled_incentives: Number(r.total_settled_incentives ?? 0),
        daily_disbursed_total: Number(r.daily_disbursed_total ?? 0),
        daily_processing_total: Number(r.daily_processing_total ?? 0),
        approved_unpaid_total: Number(r.approved_unpaid_total ?? 0),
        pending_approval_total: Number(r.pending_approval_total ?? 0),
      })),
    };
  }

  async getBeneficiary(user: AuthUser, agentId: number): Promise<any> {
    if (!this.canApprove(user) && Number(user.id) !== Number(agentId)) {
      throw new ForbiddenException('You are only authorized to view your own beneficiary settings');
    }

    const [rows] = await getPool().execute(
      `SELECT id, user_id, payment_method, account_holder_name, bank_name, account_number_masked, ifsc_code, upi_id_masked, is_verified, updated_at
       FROM incentive_beneficiaries
       WHERE user_id = ?`,
      [agentId],
    );

    const bank = (rows as any[]).find((r) => r.payment_method === 'bank_transfer') ?? null;
    const upi = (rows as any[]).find((r) => r.payment_method === 'upi') ?? null;

    return {
      agent_id: agentId,
      bank_transfer: bank
        ? {
            name: bank.account_holder_name,
            bank_name: bank.bank_name,
            masked_account: bank.account_number_masked,
            ifsc: bank.ifsc_code,
            is_verified: Boolean(bank.is_verified),
          }
        : null,
      upi: upi
        ? {
            name: upi.account_holder_name,
            masked_upi: upi.upi_id_masked,
            is_verified: Boolean(upi.is_verified),
          }
        : null,
    };
  }

  async upsertBeneficiary(
    user: AuthUser,
    input: {
      agentId: number;
      paymentMethod: 'bank_transfer' | 'upi';
      accountHolderName?: string;
      bankName?: string;
      accountNumber?: string;
      ifscCode?: string;
      upiId?: string;
    },
  ): Promise<any> {
    if (!this.canApprove(user) && Number(user.id) !== Number(input.agentId)) {
      throw new ForbiddenException('You are only authorized to configure your own beneficiary settings');
    }

    if (input.paymentMethod === 'bank_transfer') {
      const acc = (input.accountNumber || '').trim();
      if (acc.length < 6) {
        throw new BadRequestException('A valid bank account number is required');
      }
      const masked = this.maskAccount(acc);
      const encrypted = crypto.createHash('sha256').update(acc).digest('hex');

      const [existing]: any = await getPool().execute(
        `SELECT id FROM incentive_beneficiaries WHERE user_id = ? AND payment_method = 'bank_transfer' LIMIT 1`,
        [input.agentId],
      );
      if (existing.length > 0) {
        await getPool().execute(
          `UPDATE incentive_beneficiaries
           SET account_holder_name = ?, bank_name = ?, account_number_masked = ?, account_number_encrypted = ?, ifsc_code = ?, updated_at = NOW()
           WHERE id = ? LIMIT 1`,
          [
            input.accountHolderName || null,
            input.bankName || null,
            masked,
            encrypted,
            (input.ifscCode || '').toUpperCase() || null,
            Number(existing[0].id),
          ],
        );
      } else {
        await getPool().execute(
          `INSERT INTO incentive_beneficiaries
             (user_id, payment_method, account_holder_name, bank_name, account_number_masked, account_number_encrypted, ifsc_code, is_verified, created_at, updated_at)
           VALUES (?, 'bank_transfer', ?, ?, ?, ?, ?, 0, NOW(), NOW())`,
          [
            input.agentId,
            input.accountHolderName || null,
            input.bankName || null,
            masked,
            encrypted,
            (input.ifscCode || '').toUpperCase() || null,
          ],
        );
      }
    } else {
      const upi = (input.upiId || '').trim().toLowerCase();
      if (!upi.includes('@')) {
        throw new BadRequestException('A valid UPI ID is required');
      }
      const masked = this.maskUpi(upi);
      const encrypted = crypto.createHash('sha256').update(upi).digest('hex');

      const [existing]: any = await getPool().execute(
        `SELECT id FROM incentive_beneficiaries WHERE user_id = ? AND payment_method = 'upi' LIMIT 1`,
        [input.agentId],
      );
      if (existing.length > 0) {
        await getPool().execute(
          `UPDATE incentive_beneficiaries
           SET account_holder_name = ?, upi_id_masked = ?, upi_id_encrypted = ?, updated_at = NOW()
           WHERE id = ? LIMIT 1`,
          [input.accountHolderName || null, masked, encrypted, Number(existing[0].id)],
        );
      } else {
        await getPool().execute(
          `INSERT INTO incentive_beneficiaries
             (user_id, payment_method, account_holder_name, upi_id_masked, upi_id_encrypted, is_verified, created_at, updated_at)
           VALUES (?, 'upi', ?, ?, ?, 0, NOW(), NOW())`,
          [input.agentId, input.accountHolderName || null, masked, encrypted],
        );
      }
    }

    return this.getBeneficiary(user, input.agentId);
  }
}
