import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { countWorkingDaysInRange } from '../leaves/leaves.service';
import { computePayrollForUserMonth } from './payroll.calculator';

@Injectable()
export class PayrollService extends BaseRepository {
  listPeriods() {
    return this.findMany<Record<string, unknown>>(
      `SELECT id, year, month, status, total_employees AS totalEmployees,
              total_gross AS totalGross, total_deductions AS totalDeductions,
              total_net AS totalNet, total_pf AS totalPf, total_tds AS totalTds,
              total_bonus AS totalBonus, total_incentives AS totalIncentives,
              total_loan_emi AS totalLoanEmi,
              finalized_at AS finalizedAt, created_at AS createdAt
       FROM hr_payroll_runs
       ORDER BY year DESC, month DESC`,
    );
  }

  async getRunDetails(runId: number) {
    const run = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM hr_payroll_runs WHERE id = ? LIMIT 1',
      [runId],
    );
    if (!run) throw new NotFoundException({ message: 'Payroll run not found', errorCode: 'NOT_FOUND' });

    const items = await this.findMany<Record<string, unknown>>(
      `SELECT i.id, i.user_id AS userId, u.full_name AS fullName, u.employee_id AS employeeId,
              u.department, u.job_title AS designation,
              i.status, i.gross_salary AS grossSalary, i.total_deductions AS totalDeductions,
              i.net_salary AS netSalary, i.exceptions_json AS exceptions,
              i.calculation_json AS calculation
       FROM hr_payroll_run_items i
       JOIN users u ON u.id = i.user_id
       WHERE i.run_id = ?
       ORDER BY u.full_name ASC`,
      [runId],
    );

    const parsedItems = items.map((it) => ({
      ...it,
      exceptions:
        typeof it.exceptions === 'string' ? JSON.parse(it.exceptions) : (it.exceptions ?? []),
      calculation:
        typeof it.calculation === 'string' ? JSON.parse(it.calculation) : it.calculation,
    }));

    return { run, items: parsedItems };
  }

  async calculateRun(year: number, month: number, actor: AuthUser) {
    const existingRun = await this.findOne<{ id: number; status: string }>(
      'SELECT id, status FROM hr_payroll_runs WHERE year = ? AND month = ? LIMIT 1',
      [year, month],
    );
    if (existingRun && ['FINALIZED', 'PAID'].includes(existingRun.status)) {
      throw new ConflictException({
        message: 'Payroll for this month is already finalized and immutable',
        errorCode: 'PAYROLL_FINALIZED',
      });
    }

    const lastDayNum = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const monthStart = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
    const monthEnd = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;

    const holidaysRows = await this.findMany<{ d: string }>(
      `SELECT DATE_FORMAT(holiday_date, '%Y-%m-%d') AS d
       FROM holidays WHERE country_code = 'US' AND holiday_date BETWEEN ? AND ?`,
      [monthStart, monthEnd],
    );
    const holidaySet = new Set(holidaysRows.map((h) => h.d));
    const fullMonthWorkingDays = countWorkingDaysInRange(monthStart, monthEnd, holidaySet);

    const users = await this.findMany<Record<string, unknown>>(
      `SELECT id, employee_id, full_name, role, department, job_title,
              DATE_FORMAT(date_of_joining, '%Y-%m-%d') AS doj,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS created_ymd
       FROM users
       WHERE is_active = 1
         AND (client_id IS NULL OR client_id = 0)
         AND (vendor_id IS NULL OR vendor_id = 0)
       ORDER BY full_name ASC`,
    );

    const computedRows: Array<{
      userId: number;
      status: string;
      gross: number;
      deductions: number;
      net: number;
      pf: number;
      tds: number;
      bonus: number;
      incentives: number;
      loanEmi: number;
      exceptions: string[];
      calculation: Record<string, unknown>;
    }> = [];

    for (const u of users) {
      const uid = Number(u.id);
      const joinDate = (u.doj as string | null) || (u.created_ymd as string | null) || null;

      const sal = await this.findOne<Record<string, unknown>>(
        `SELECT * FROM hr_salary_structures
         WHERE user_id = ? AND effective_date <= ?
         ORDER BY effective_date DESC, id DESC LIMIT 1`,
        [uid, monthEnd],
      );

      if (!sal) {
        computedRows.push({
          userId: uid,
          status: 'EXCEPTION',
          gross: 0,
          deductions: 0,
          net: 0,
          pf: 0,
          tds: 0,
          bonus: 0,
          incentives: 0,
          loanEmi: 0,
          exceptions: ['MISSING_SALARY_STRUCTURE'],
          calculation: { user: u, missingSalary: true },
        });
        continue;
      }

      const attStart = joinDate && joinDate > monthStart ? joinDate : monthStart;
      const workingDays = countWorkingDaysInRange(attStart, monthEnd, holidaySet);

      const attAgg = await this.findOne<Record<string, unknown>>(
        `SELECT
           SUM(CASE WHEN status IN ('Full Day', 'Present') THEN 1 ELSE 0 END) AS presentDays,
           SUM(CASE WHEN status = 'Half Day' THEN 1 ELSE 0 END) AS halfDays,
           SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absentDays,
           SUM(CASE WHEN status IN ('NCNS', 'ncns') THEN 1 ELSE 0 END) AS ncnsDays,
           SUM(CASE WHEN status IN ('Paid Leave', 'paid_leave') THEN 1 ELSE 0 END) AS paidLeaveDays,
           SUM(CASE WHEN status IN ('Unpaid Leave', 'unpaid_leave') THEN 1 ELSE 0 END) AS unpaidLeaveDays,
           SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS openDays
         FROM hr_attendance_days
         WHERE user_id = ? AND work_date BETWEEN ? AND ?`,
        [uid, attStart, monthEnd],
      );

      const bonusRow = await this.findOne<{ total: number }>(
        'SELECT COALESCE(SUM(amount), 0) AS total FROM hr_bonuses WHERE user_id = ? AND year = ? AND month = ?',
        [uid, year, month],
      );

      // Consume approved/locked FunnelTrack360 incentive snapshot if available
      const incRow = await this.findOne<{ inc: number }>(
        `SELECT COALESCE(total_incentives, 0) AS inc
         FROM productivity_month_snapshots
         WHERE agent_id = ? AND year = ? AND month = ? LIMIT 1`,
        [uid, year, month],
      );

      const loanRows = await this.findMany<Record<string, unknown>>(
        `SELECT l.id, l.remaining_amount, l.emi_amount,
                (SELECT d.amount FROM hr_loan_deductions d WHERE d.loan_id = l.id AND d.year = ? AND d.month = ? LIMIT 1) AS existing_ded
         FROM hr_loans l
         WHERE l.user_id = ? AND l.active = 1 AND l.start_date <= ?`,
        [year, month, uid, monthEnd],
      );

      let loanEmi = 0;
      for (const l of loanRows) {
        if (l.existing_ded !== null && l.existing_ded !== undefined) {
          loanEmi += Number(l.existing_ded);
        } else {
          loanEmi += Math.min(Number(l.emi_amount || 0), Number(l.remaining_amount || 0));
        }
      }

      const calc = computePayrollForUserMonth({
        year,
        month,
        joinDate,
        fullMonthWorkingDays,
        workingDays,
        presentDays: Number(attAgg?.presentDays ?? 0),
        halfDays: Number(attAgg?.halfDays ?? 0),
        absentDays: Number(attAgg?.absentDays ?? 0),
        ncnsDays: Number(attAgg?.ncnsDays ?? 0),
        paidLeaveDays: Number(attAgg?.paidLeaveDays ?? 0),
        unpaidLeaveDays: Number(attAgg?.unpaidLeaveDays ?? 0),
        salaryStructure: {
          structureType: String(sal.structure_type || 'Standard'),
          locked: Number(sal.locked) === 1,
          basic: Number(sal.basic || 0),
          hra: Number(sal.hra || 0),
          conveyance: Number(sal.conveyance || 0),
          medical: Number(sal.medical || 0),
          specialAllowance: Number(sal.special_allowance || 0),
          otherAllowance: Number(sal.other_allowance || 0),
          totalSalary: Number(sal.total_salary || 0),
          pf: Number(sal.pf || 0),
          professionalTax: Number(sal.professional_tax || 0),
          tds: Number(sal.tds || 0),
        },
        incentives: Number(incRow?.inc ?? 0),
        bonus: Number(bonusRow?.total ?? 0),
        loanEmi,
      });

      const exceptions: string[] = [];
      if (Number(attAgg?.openDays ?? 0) > 0) exceptions.push('OPEN_ATTENDANCE_DAYS');

      computedRows.push({
        userId: uid,
        status: exceptions.length ? 'WARNING' : 'CALCULATED',
        gross: calc.earnings.gross,
        deductions: calc.deductions.total,
        net: calc.net_salary,
        pf: calc.deductions.pf,
        tds: calc.deductions.tds,
        bonus: calc.earnings.bonus,
        incentives: calc.earnings.incentives,
        loanEmi: calc.deductions.loan_emi,
        exceptions,
        calculation: {
          user: {
            id: uid,
            name: String(u.full_name || ''),
            role: String(u.role || ''),
            job_title: String(u.job_title || ''),
            department: String(u.department || ''),
            employee_id: String(u.employee_id || ''),
          },
          period: { year, month },
          ...calc,
        },
      });
    }

    const totals = computedRows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.gross,
        deductions: acc.deductions + r.deductions,
        net: acc.net + r.net,
        pf: acc.pf + r.pf,
        tds: acc.tds + r.tds,
        bonus: acc.bonus + r.bonus,
        incentives: acc.incentives + r.incentives,
        loanEmi: acc.loanEmi + r.loanEmi,
      }),
      { gross: 0, deductions: 0, net: 0, pf: 0, tds: 0, bonus: 0, incentives: 0, loanEmi: 0 },
    );

    const runId = await withTransaction(async (conn) => {
      let id = existingRun?.id;
      if (id) {
        await this.execute(
          `UPDATE hr_payroll_runs
           SET status = 'CALCULATED', total_employees = ?, total_gross = ?, total_deductions = ?,
               total_net = ?, total_pf = ?, total_tds = ?, total_bonus = ?, total_incentives = ?,
               total_loan_emi = ?, updated_at = NOW()
           WHERE id = ?`,
          [
            computedRows.length,
            totals.gross,
            totals.deductions,
            totals.net,
            totals.pf,
            totals.tds,
            totals.bonus,
            totals.incentives,
            totals.loanEmi,
            id,
          ],
          conn,
        );
        await this.execute('DELETE FROM hr_payroll_run_items WHERE run_id = ?', [id], conn);
      } else {
        const res = await this.execute(
          `INSERT INTO hr_payroll_runs
            (year, month, status, total_employees, total_gross, total_deductions, total_net,
             total_pf, total_tds, total_bonus, total_incentives, total_loan_emi, created_by)
           VALUES (?, ?, 'CALCULATED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            year,
            month,
            computedRows.length,
            totals.gross,
            totals.deductions,
            totals.net,
            totals.pf,
            totals.tds,
            totals.bonus,
            totals.incentives,
            totals.loanEmi,
            actor.id,
          ],
          conn,
        );
        id = Number(res.insertId);
      }

      for (const r of computedRows) {
        await this.execute(
          `INSERT INTO hr_payroll_run_items
            (run_id, user_id, status, gross_salary, total_deductions, net_salary, exceptions_json, calculation_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            r.userId,
            r.status,
            r.gross,
            r.deductions,
            r.net,
            JSON.stringify(r.exceptions),
            JSON.stringify(r.calculation),
          ],
          conn,
        );
      }

      await this.execute(
        `INSERT INTO hr_payroll_audit_logs (run_id, year, month, actor_user_id, action, details_json)
         VALUES (?, ?, ?, ?, 'payroll.calculated', ?)`,
        [id, year, month, actor.id, JSON.stringify({ totalEmployees: computedRows.length, net: totals.net })],
        conn,
      );

      return id;
    });

    return this.getRunDetails(runId);
  }

  async submitRun(runId: number, actor: AuthUser) {
    const res = await this.execute(
      `UPDATE hr_payroll_runs SET status = 'UNDER_REVIEW', submitted_by = ?, submitted_at = NOW()
       WHERE id = ? AND status IN ('CALCULATED', 'REOPENED')`,
      [actor.id, runId],
    );
    if (res.affectedRows === 0) {
      throw new BadRequestException({ message: 'Run cannot be submitted in its current status', errorCode: 'INVALID_STATUS' });
    }
    return { id: runId, status: 'UNDER_REVIEW' };
  }

  async approveRun(runId: number, actor: AuthUser) {
    const res = await this.execute(
      `UPDATE hr_payroll_runs SET status = 'APPROVED', approved_by = ?, approved_at = NOW()
       WHERE id = ? AND status IN ('UNDER_REVIEW', 'CALCULATED')`,
      [actor.id, runId],
    );
    if (res.affectedRows === 0) {
      throw new BadRequestException({ message: 'Run cannot be approved in its current status', errorCode: 'INVALID_STATUS' });
    }
    return { id: runId, status: 'APPROVED' };
  }

  async finalizeRun(runId: number, actor: AuthUser) {
    return withTransaction(async (conn) => {
      const run = await this.findOne<{ id: number; year: number; month: number; status: string }>(
        'SELECT id, year, month, status FROM hr_payroll_runs WHERE id = ? LIMIT 1',
        [runId],
        conn,
      );
      if (!run) throw new NotFoundException({ message: 'Payroll run not found', errorCode: 'NOT_FOUND' });
      if (run.status === 'FINALIZED' || run.status === 'PAID') {
        throw new ConflictException({ message: 'Payroll run already finalized', errorCode: 'ALREADY_FINALIZED' });
      }
      if (run.status !== 'APPROVED') {
        throw new BadRequestException({ message: 'Payroll run must be APPROVED before finalization', errorCode: 'NOT_APPROVED' });
      }

      const items = await this.findMany<{ user_id: number; status: string; calculation_json: string }>(
        'SELECT user_id, status, calculation_json FROM hr_payroll_run_items WHERE run_id = ?',
        [runId],
        conn,
      );

      const lastDayNum = new Date(Date.UTC(run.year, run.month, 0)).getUTCDate();
      const monthEnd = `${String(run.year).padStart(4, '0')}-${String(run.month).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;

      for (const item of items) {
        if (item.status === 'EXCEPTION') continue;
        const jsonStr =
          typeof item.calculation_json === 'string'
            ? item.calculation_json
            : JSON.stringify(item.calculation_json);

        // Upsert legacy hr_payslips snapshot
        await this.execute(
          `INSERT INTO hr_payslips (user_id, year, month, salary_data, generated_at, generated_by)
           VALUES (?, ?, ?, ?, NOW(), ?)
           ON DUPLICATE KEY UPDATE salary_data = VALUES(salary_data), generated_at = NOW(), generated_by = VALUES(generated_by)`,
          [item.user_id, run.year, run.month, jsonStr, actor.id],
          conn,
        );

        // Idempotent loan EMI deduction (matching finalizeLoanDeductionsForMonth)
        const loans = await this.findMany<{ id: number; remaining_amount: number; emi_amount: number }>(
          'SELECT id, remaining_amount, emi_amount FROM hr_loans WHERE user_id = ? AND active = 1 AND start_date <= ?',
          [item.user_id, monthEnd],
          conn,
        );
        for (const loan of loans) {
          const existingDed = await this.findOne<{ id: number }>(
            'SELECT id FROM hr_loan_deductions WHERE loan_id = ? AND year = ? AND month = ? LIMIT 1',
            [loan.id, run.year, run.month],
            conn,
          );
          if (existingDed) continue;
          const rem = Number(loan.remaining_amount || 0);
          const emi = Number(loan.emi_amount || 0);
          if (rem <= 0 || emi <= 0) continue;
          const amt = Math.min(emi, rem);
          await this.execute(
            'INSERT INTO hr_loan_deductions (loan_id, user_id, year, month, amount, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
            [loan.id, item.user_id, run.year, run.month, amt],
            conn,
          );
          await this.execute(
            'UPDATE hr_loans SET remaining_amount = GREATEST(0, remaining_amount - ?) WHERE id = ?',
            [amt, loan.id],
            conn,
          );
          await this.execute(
            'UPDATE hr_loans SET active = 0 WHERE id = ? AND remaining_amount <= 0',
            [loan.id],
            conn,
          );
        }
      }

      await this.execute(
        `INSERT INTO hr_payroll_month_locks (year, month, locked_by, locked_at)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE locked_by = VALUES(locked_by), locked_at = NOW()`,
        [run.year, run.month, actor.id],
        conn,
      );

      await this.execute(
        `UPDATE hr_payroll_runs SET status = 'FINALIZED', finalized_by = ?, finalized_at = NOW() WHERE id = ?`,
        [actor.id, runId],
        conn,
      );

      await this.execute(
        `INSERT INTO hr_payroll_audit_logs (run_id, year, month, actor_user_id, action)
         VALUES (?, ?, ?, ?, 'payroll.finalized')`,
        [runId, run.year, run.month, actor.id],
        conn,
      );

      return { id: runId, status: 'FINALIZED' };
    });
  }

  async getEmployeePayslips(targetUserId: number, actor: AuthUser) {
    const isAdminOrHr =
      normalizeRole(actor.role) === 'admin' ||
      actor.permissions.includes('*') ||
      actor.permissions.includes('hr.payroll');
    if (!isAdminOrHr && actor.id !== targetUserId) {
      throw new ForbiddenException({ message: 'You can only view your own payslips', errorCode: 'FORBIDDEN' });
    }

    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT id, user_id AS userId, year, month, salary_data AS salaryData, generated_at AS generatedAt
       FROM hr_payslips
       WHERE user_id = ?
       ORDER BY year DESC, month DESC`,
      [targetUserId],
    );

    return rows.map((r) => ({
      id: Number(r.id),
      userId: Number(r.userId),
      year: Number(r.year),
      month: Number(r.month),
      generatedAt: r.generatedAt,
      salaryData:
        typeof r.salaryData === 'string' ? JSON.parse(r.salaryData) : r.salaryData,
    }));
  }

  async generatePayslipPdfBuffer(
    targetUserId: number,
    year: number,
    month: number,
    actor: AuthUser,
  ): Promise<Buffer> {
    const isAdmin = normalizeRole(actor.role) === 'admin' || actor.permissions.includes('*');
    const isHr = isAdmin || actor.permissions.includes('hr.payroll');
    if (!isHr && actor.id !== targetUserId) {
      throw new ForbiddenException({ message: 'Access denied', errorCode: 'FORBIDDEN' });
    }

    const row = await this.findOne<{ salary_data: string }>(
      'SELECT salary_data FROM hr_payslips WHERE user_id = ? AND year = ? AND month = ? LIMIT 1',
      [targetUserId, year, month],
    );
    if (!row) throw new NotFoundException({ message: 'Payslip not found', errorCode: 'NOT_FOUND' });

    const data =
      typeof row.salary_data === 'string'
        ? (JSON.parse(row.salary_data) as Record<string, Record<string, unknown> & number>)
        : (row.salary_data as Record<string, Record<string, unknown> & number>);

    const u = (data.user || {}) as Record<string, unknown>;
    const att = (data.attendance || {}) as Record<string, unknown>;
    const earn = (data.earnings || {}) as Record<string, unknown>;
    const ded = (data.deductions || {}) as Record<string, unknown>;

    const lines = [
      'DEMANDFLOW BRIDGE - PAYSLIP',
      `Period: ${year}-${String(month).padStart(2, '0')}`,
      `Employee: ${u.name || ''} (${u.employee_id || ''})`,
      `Department: ${u.department || ''} | Designation: ${u.job_title || ''}`,
      `Working Days: ${att.salary_working_days ?? att.working_days ?? 0} | Payable Days: ${att.salary_payable_days ?? att.paid_days ?? 0}`,
      `Basic: ${earn.basic ?? 0} | HRA: ${earn.hra ?? 0} | Bonus: ${earn.bonus ?? 0} | Incentives: ${earn.incentives ?? 0}`,
      `Gross Salary: ${earn.gross ?? 0}`,
      `PF: ${ded.pf ?? 0} | PT: ${ded.professional_tax ?? 0} | TDS: ${ded.tds ?? 0} | Loan EMI: ${ded.loan_emi ?? 0} | NCNS: ${ded.ncns_penalty_amount ?? 0}`,
      `Total Deductions: ${ded.total ?? 0}`,
      `NET PAYABLE SALARY: ${data.net_salary ?? 0}`,
    ];

    return buildSimplePdfBuffer(lines);
  }
}

function buildSimplePdfBuffer(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  let y = 760;
  const textOps = lines
    .map((l, idx) => {
      const fontSize = idx === 0 ? 14 : 10;
      const op = `BT /F1 ${fontSize} Tf 50 ${y} Td (${esc(l)}) Tj ET`;
      y -= idx === 0 ? 28 : 20;
      return op;
    })
    .join('\n');

  const stream = textOps;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}
