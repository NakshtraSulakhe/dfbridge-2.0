import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';

@Injectable()
export class LoansService extends BaseRepository {
  listLoans() {
    return this.findMany<Record<string, unknown>>(
      `SELECT l.id, l.user_id AS userId, u.full_name AS employeeName, u.employee_id AS employeeId,
              l.total_amount AS totalAmount, l.remaining_amount AS remainingAmount,
              l.emi_amount AS emiAmount, DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate,
              l.active, COALESCE(m.status, CASE WHEN l.active = 1 THEN 'Approved' ELSE 'Settled' END) AS status,
              m.total_installments AS totalInstallments, m.purpose, l.created_at AS createdAt
       FROM hr_loans l
       JOIN users u ON u.id = l.user_id
       LEFT JOIN hr_loan_metadata m ON m.loan_id = l.id
       ORDER BY l.id DESC`,
    );
  }

  async createLoan(
    input: {
      userId: number;
      totalAmount: number;
      emiAmount: number;
      startDate: string;
      totalInstallments?: number;
      purpose?: string;
      autoApprove?: boolean;
    },
    actor: AuthUser,
  ) {
    if (input.emiAmount > input.totalAmount) {
      throw new BadRequestException({
        message: 'EMI amount cannot exceed total loan principal',
        errorCode: 'VALIDATION_ERROR',
      });
    }
    return withTransaction(async (conn) => {
      const active = input.autoApprove ? 1 : 0;
      const res = await this.execute(
        `INSERT INTO hr_loans (user_id, total_amount, remaining_amount, emi_amount, start_date, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
        [input.userId, input.totalAmount, input.totalAmount, input.emiAmount, input.startDate, active],
        conn,
      );
      const loanId = Number(res.insertId);
      const status = input.autoApprove ? 'Approved' : 'Pending';
      await this.execute(
        `INSERT INTO hr_loan_metadata (loan_id, status, total_installments, purpose, approved_by, approved_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          loanId,
          status,
          input.totalInstallments ?? Math.ceil(input.totalAmount / input.emiAmount),
          input.purpose || null,
          input.autoApprove ? actor.id : null,
          input.autoApprove ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
        ],
        conn,
      );
      return { id: loanId, status, ...input };
    });
  }

  async approveLoan(loanId: number, decision: 'Approved' | 'Rejected', actor: AuthUser) {
    return withTransaction(async (conn) => {
      const loan = await this.findOne<Record<string, unknown>>(
        'SELECT * FROM hr_loans WHERE id = ? LIMIT 1',
        [loanId],
        conn,
      );
      if (!loan) throw new NotFoundException({ message: 'Loan not found', errorCode: 'NOT_FOUND' });

      await this.execute(
        'UPDATE hr_loans SET active = ? WHERE id = ?',
        [decision === 'Approved' ? 1 : 0, loanId],
        conn,
      );
      await this.execute(
        `INSERT INTO hr_loan_metadata (loan_id, status, approved_by, approved_at)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE status = VALUES(status), approved_by = VALUES(approved_by), approved_at = NOW()`,
        [loanId, decision, actor.id],
        conn,
      );
      return { id: loanId, status: decision };
    });
  }

  async settleLoan(loanId: number) {
    return withTransaction(async (conn) => {
      const loan = await this.findOne<{ id: number; remaining_amount: number }>(
        'SELECT id, remaining_amount FROM hr_loans WHERE id = ? LIMIT 1',
        [loanId],
        conn,
      );
      if (!loan) throw new NotFoundException({ message: 'Loan not found', errorCode: 'NOT_FOUND' });
      await this.execute(
        'UPDATE hr_loans SET remaining_amount = 0, active = 0 WHERE id = ?',
        [loanId],
        conn,
      );
      await this.execute(
        `INSERT INTO hr_loan_metadata (loan_id, status, settled_at)
         VALUES (?, 'Settled', NOW())
         ON DUPLICATE KEY UPDATE status = 'Settled', settled_at = NOW()`,
        [loanId],
        conn,
      );
      return { id: loanId, status: 'Settled' };
    });
  }

  getRepayments(loanId: number) {
    return this.findMany<Record<string, unknown>>(
      `SELECT id, loan_id AS loanId, user_id AS userId, year, month, amount, created_at AS createdAt
       FROM hr_loan_deductions
       WHERE loan_id = ?
       ORDER BY year DESC, month DESC`,
      [loanId],
    );
  }

  listBonuses(year?: number, month?: number) {
    if (year && month) {
      return this.findMany<Record<string, unknown>>(
        `SELECT b.id, b.user_id AS userId, u.full_name AS employeeName, u.employee_id AS employeeId,
                b.year, b.month, b.amount, b.reason, b.created_at AS createdAt
         FROM hr_bonuses b
         JOIN users u ON u.id = b.user_id
         WHERE b.year = ? AND b.month = ?
         ORDER BY b.id DESC`,
        [year, month],
      );
    }
    return this.findMany<Record<string, unknown>>(
      `SELECT b.id, b.user_id AS userId, u.full_name AS employeeName, u.employee_id AS employeeId,
              b.year, b.month, b.amount, b.reason, b.created_at AS createdAt
       FROM hr_bonuses b
       JOIN users u ON u.id = b.user_id
       ORDER BY b.id DESC LIMIT 100`,
    );
  }

  async addBonus(userId: number, year: number, month: number, amount: number, reason: string) {
    const res = await this.execute(
      `INSERT INTO hr_bonuses (user_id, year, month, amount, reason, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [userId, year, month, amount, reason.trim()],
    );
    return { id: Number(res.insertId), userId, year, month, amount, reason };
  }
}
