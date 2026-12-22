import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

export interface LeavePolicyConfig {
  id: number;
  name: string;
  joiningMinWorkingDays: number;
  policyEffectiveFrom: string;
  monthlyAccrualDays: number;
  allowHalfDay: boolean;
  holidayCountryCode: string;
}

export function countWorkingDaysInRange(
  startYmd: string,
  endYmd: string,
  holidaySet: Set<string>,
): number {
  if (startYmd > endYmd) return 0;
  let count = 0;
  const cur = new Date(`${startYmd}T12:00:00Z`);
  const end = new Date(`${endYmd}T12:00:00Z`);
  while (cur <= end) {
    const dow = cur.getUTCDay();
    const ymd = cur.toISOString().slice(0, 10);
    if (dow !== 0 && dow !== 6 && !holidaySet.has(ymd)) {
      count++;
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

export function computePaidLeaveEligibility(
  joinDateYmd: string | null,
  policy: LeavePolicyConfig,
  holidaySet: Set<string>,
) {
  if (!joinDateYmd) {
    return {
      joinDate: null,
      periodStart: null,
      workingDaysFromJoinInMonth: 0,
      requiredWorkingDays: policy.joiningMinWorkingDays,
      eligibleInJoiningMonth: false,
    };
  }
  const [y, m] = joinDateYmd.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const workingDaysFromJoin = countWorkingDaysInRange(joinDateYmd, lastDay, holidaySet);
  const eligibleInJoiningMonth = workingDaysFromJoin > policy.joiningMinWorkingDays;

  let periodStart = joinDateYmd;
  if (!eligibleInJoiningMonth) {
    const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    periodStart = nextMonth;
  }
  if (periodStart < policy.policyEffectiveFrom) {
    periodStart = policy.policyEffectiveFrom;
  }

  return {
    joinDate: joinDateYmd,
    periodStart,
    workingDaysFromJoinInMonth: workingDaysFromJoin,
    requiredWorkingDays: policy.joiningMinWorkingDays,
    eligibleInJoiningMonth,
  };
}

@Injectable()
export class LeavesService extends BaseRepository {
  async getActivePolicy(): Promise<LeavePolicyConfig> {
    const row = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM hr_leave_policies WHERE is_active = 1 ORDER BY id DESC LIMIT 1',
    );
    if (!row) {
      return {
        id: 1,
        name: 'Default Paid Leave Policy',
        joiningMinWorkingDays: 10,
        policyEffectiveFrom: '2026-06-01',
        monthlyAccrualDays: 1,
        allowHalfDay: false,
        holidayCountryCode: 'US',
      };
    }
    return {
      id: Number(row.id),
      name: String(row.name),
      joiningMinWorkingDays: Number(row.joining_min_working_days ?? 10),
      policyEffectiveFrom: String(row.policy_effective_from).slice(0, 10),
      monthlyAccrualDays: Number(row.monthly_accrual_days ?? 1),
      allowHalfDay: Number(row.allow_half_day) === 1,
      holidayCountryCode: String(row.holiday_country_code || 'US'),
    };
  }

  async updatePolicy(
    id: number,
    input: Partial<{
      name: string;
      joiningMinWorkingDays: number;
      policyEffectiveFrom: string;
      monthlyAccrualDays: number;
      allowHalfDay: boolean;
      holidayCountryCode: string;
    }>,
  ) {
    const cur = await this.getActivePolicy();
    await this.execute(
      `UPDATE hr_leave_policies
       SET name = ?, joining_min_working_days = ?, policy_effective_from = ?,
           monthly_accrual_days = ?, allow_half_day = ?, holiday_country_code = ?
       WHERE id = ?`,
      [
        input.name ?? cur.name,
        input.joiningMinWorkingDays ?? cur.joiningMinWorkingDays,
        input.policyEffectiveFrom ?? cur.policyEffectiveFrom,
        input.monthlyAccrualDays ?? cur.monthlyAccrualDays,
        input.allowHalfDay !== undefined ? (input.allowHalfDay ? 1 : 0) : cur.allowHalfDay ? 1 : 0,
        input.holidayCountryCode ?? cur.holidayCountryCode,
        id,
      ],
    );
    return this.getActivePolicy();
  }

  private async getHolidaySet(startYmd: string, endYmd: string, countryCode: string) {
    const rows = await this.findMany<{ d: string }>(
      `SELECT DATE_FORMAT(holiday_date, '%Y-%m-%d') AS d
       FROM holidays
       WHERE country_code = ? AND holiday_date BETWEEN ? AND ?`,
      [countryCode, startYmd, endYmd],
    );
    return new Set(rows.map((r) => r.d));
  }

  async getLeaveBalance(userId: number, asOfDate?: string) {
    const policy = await this.getActivePolicy();
    const asOf = asOfDate || new Date().toISOString().slice(0, 10);

    const userRow = await this.findOne<{ doj: string | null; created: string }>(
      `SELECT DATE_FORMAT(date_of_joining, '%Y-%m-%d') AS doj,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS created
       FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    const joinDate = userRow?.doj || userRow?.created || null;
    const holidaySet = joinDate
      ? await this.getHolidaySet(joinDate, `${joinDate.slice(0, 7)}-31`, policy.holidayCountryCode)
      : new Set<string>();

    const elig = computePaidLeaveEligibility(joinDate, policy, holidaySet);
    const periodStart = elig.periodStart || asOf;

    let entitled = 0;
    if (periodStart <= asOf) {
      const [sy, sm] = periodStart.split('-').map(Number);
      const [ey, em] = asOf.split('-').map(Number);
      const months = Math.max(0, (ey - sy) * 12 + (em - sm) + 1);
      entitled = Math.floor(months * policy.monthlyAccrualDays);
    }

    const takenRows = await this.findMany<{ d: string }>(
      `SELECT DATE_FORMAT(leave_date, '%Y-%m-%d') AS d
       FROM hr_leave_requests
       WHERE user_id = ? AND leave_type = 'Paid Leave' AND status = 'Approved'
         AND leave_date BETWEEN ? AND ?
       UNION
       SELECT DATE_FORMAT(work_date, '%Y-%m-%d') AS d
       FROM hr_attendance_days
       WHERE user_id = ? AND status = 'Paid Leave' AND work_date BETWEEN ? AND ?`,
      [userId, periodStart, asOf, userId, periodStart, asOf],
    );
    const pendingRow = await this.findOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM hr_leave_requests
       WHERE user_id = ? AND leave_type = 'Paid Leave' AND status = 'Pending' AND leave_date >= ?`,
      [userId, periodStart],
    );

    const taken = takenRows.length;
    const pending = Number(pendingRow?.cnt ?? 0);
    const available = Math.max(0, entitled - taken - pending);

    return {
      userId,
      asOfDate: asOf,
      policy,
      eligibility: elig,
      entitled,
      taken,
      pending,
      available,
      takenDates: takenRows.map((r) => r.d).sort().reverse(),
    };
  }

  async listLeaves(actor: AuthUser, status?: string) {
    const isAdminOrHr =
      normalizeRole(actor.role) === 'admin' ||
      actor.permissions.includes('*') ||
      actor.permissions.includes('hr.attendance_admin') ||
      actor.permissions.includes('hr.access');

    const where: string[] = [];
    const params: unknown[] = [];
    if (!isAdminOrHr) {
      where.push('r.user_id = ?');
      params.push(actor.id);
    }
    if (status) {
      where.push('r.status = ?');
      params.push(status);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return this.findMany<Record<string, unknown>>(
      `SELECT r.id, r.user_id AS userId, u.full_name AS employeeName, u.employee_id AS employeeId,
              DATE_FORMAT(r.leave_date, '%Y-%m-%d') AS leaveDate,
              r.leave_type AS leaveType, r.status, r.reason,
              r.requested_at AS requestedAt, r.review_notes AS reviewNotes
       FROM hr_leave_requests r
       JOIN users u ON u.id = r.user_id
       ${whereSql}
       ORDER BY CASE WHEN r.status = 'Pending' THEN 0 ELSE 1 END, r.leave_date DESC, r.id DESC
       LIMIT 100`,
      params,
    );
  }

  async applyLeave(
    user: AuthUser,
    input: { leaveDate: string; leaveType: 'Paid Leave' | 'Unpaid Leave'; reason: string },
  ) {
    const d = new Date(`${input.leaveDate}T12:00:00Z`);
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) {
      throw new BadRequestException({ message: 'Leave cannot be requested on a weekly off', errorCode: 'WEEKLY_OFF' });
    }

    const policy = await this.getActivePolicy();
    const holidaySet = await this.getHolidaySet(
      input.leaveDate,
      input.leaveDate,
      policy.holidayCountryCode,
    );
    if (holidaySet.has(input.leaveDate)) {
      throw new BadRequestException({ message: 'Leave cannot be requested on a holiday', errorCode: 'HOLIDAY' });
    }

    const attDay = await this.findOne<{ punch_in: string | null; working_minutes: number }>(
      'SELECT punch_in, working_minutes FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1',
      [user.id, input.leaveDate],
    );
    if (attDay && (attDay.punch_in || Number(attDay.working_minutes) > 0)) {
      throw new ConflictException({
        message: 'Leave cannot be requested for a date with attendance activity',
        errorCode: 'ATTENDANCE_EXISTS',
      });
    }

    const existing = await this.findOne<{ id: number; status: string }>(
      'SELECT id, status FROM hr_leave_requests WHERE user_id = ? AND leave_date = ? LIMIT 1',
      [user.id, input.leaveDate],
    );
    if (existing && !['Rejected', 'Cancelled'].includes(existing.status)) {
      throw new ConflictException({
        message: 'A leave request already exists for this date',
        errorCode: 'DUPLICATE_LEAVE',
      });
    }

    if (input.leaveType === 'Paid Leave') {
      const bal = await this.getLeaveBalance(user.id, input.leaveDate);
      if (bal.available <= 0) {
        throw new BadRequestException({
          message: 'No paid leave balance is available for the selected date',
          errorCode: 'INSUFFICIENT_BALANCE',
        });
      }
    }

    const res = await this.execute(
      `INSERT INTO hr_leave_requests (user_id, leave_date, leave_type, status, reason, requested_by, requested_at, created_at, updated_at)
       VALUES (?, ?, ?, 'Pending', ?, ?, NOW(), NOW(), NOW())`,
      [user.id, input.leaveDate, input.leaveType, input.reason.trim(), user.id],
    );
    return { id: Number(res.insertId), status: 'Pending' };
  }

  async reviewLeave(id: number, decision: 'Approved' | 'Rejected', notes: string | undefined, actor: AuthUser) {
    return withTransaction(async (conn) => {
      const row = await this.findOne<Record<string, unknown>>(
        'SELECT * FROM hr_leave_requests WHERE id = ? LIMIT 1',
        [id],
        conn,
      );
      if (!row) throw new NotFoundException({ message: 'Leave request not found', errorCode: 'NOT_FOUND' });
      if (String(row.status) !== 'Pending') {
        throw new BadRequestException({ message: 'Only pending leave requests can be reviewed', errorCode: 'INVALID_STATUS' });
      }

      const targetUserId = Number(row.user_id);
      const leaveDate = String(row.leave_date).slice(0, 10);
      const leaveType = String(row.leave_type);

      if (decision === 'Approved') {
        const att = await this.findOne<{ punch_in: string | null; working_minutes: number }>(
          'SELECT punch_in, working_minutes FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1',
          [targetUserId, leaveDate],
          conn,
        );
        if (att && (att.punch_in || Number(att.working_minutes) > 0)) {
          throw new ConflictException({
            message: 'Cannot approve leave for a day that already contains attendance activity',
            errorCode: 'ATTENDANCE_EXISTS',
          });
        }

        await this.execute(
          `INSERT INTO hr_attendance_days (user_id, work_date, current_state, break_minutes, working_minutes, late_minutes, status, created_at, updated_at)
           VALUES (?, ?, 'Off', 0, 0, 0, ?, NOW(), NOW())
           ON DUPLICATE KEY UPDATE punch_in = NULL, punch_out = NULL, current_state = 'Off', break_minutes = 0, working_minutes = 0, late_minutes = 0, status = VALUES(status), updated_at = NOW()`,
          [targetUserId, leaveDate, leaveType],
          conn,
        );
      }

      await this.execute(
        `UPDATE hr_leave_requests
         SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_notes = ?, updated_at = NOW()
         WHERE id = ?`,
        [decision, actor.id, notes || null, id],
        conn,
      );

      return { id, status: decision };
    });
  }

  listHolidays(year?: number) {
    if (year) {
      return this.findMany<Record<string, unknown>>(
        `SELECT id, country_code AS countryCode, DATE_FORMAT(holiday_date, '%Y-%m-%d') AS holidayDate, name
         FROM holidays WHERE YEAR(holiday_date) = ? ORDER BY holiday_date ASC`,
        [year],
      );
    }
    return this.findMany<Record<string, unknown>>(
      `SELECT id, country_code AS countryCode, DATE_FORMAT(holiday_date, '%Y-%m-%d') AS holidayDate, name
       FROM holidays ORDER BY holiday_date DESC LIMIT 50`,
    );
  }

  async addHoliday(countryCode: string, holidayDate: string, name: string) {
    const res = await this.execute(
      'INSERT INTO holidays (country_code, holiday_date, name, created_at) VALUES (?, ?, ?, NOW())',
      [countryCode.toUpperCase(), holidayDate, name.trim()],
    );
    return { id: Number(res.insertId), countryCode, holidayDate, name };
  }
}
