import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import {
  calculateAttendanceSummary,
  resolveWorkDateForPunch,
  type AttendanceEventRecord,
} from './attendance.calculator';
import { AttendanceRepository } from './attendance.repository';

function formatInTz(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    ymd: `${parts.year}-${parts.month}-${parts.day}`,
    hms: `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}:${parts.second}`,
  };
}

function addDaysYmd(ymd: string, delta: number): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class AttendanceService {
  private readonly displayTz = 'Asia/Kolkata';

  constructor(private readonly repo: AttendanceRepository) {}

  async getMyAttendance(user: AuthUser) {
    const now = new Date();
    const local = formatInTz(now, this.displayTz);
    const yesterday = addDaysYmd(local.ymd, -1);

    const [shiftToday, shiftYesterday] = await Promise.all([
      this.repo.getUserShiftForDate(user.id, local.ymd),
      this.repo.getUserShiftForDate(user.id, yesterday),
    ]);

    const workDate = resolveWorkDateForPunch(
      local.ymd,
      local.hms,
      yesterday,
      shiftToday,
      shiftYesterday,
    );
    const shift = workDate === yesterday ? shiftYesterday : shiftToday;

    const openDay = await this.repo.getOpenAttendanceDay(user.id);
    const activeWorkDate = openDay ? String(openDay.work_date).slice(0, 10) : workDate;

    const [todayRow, events, history] = await Promise.all([
      this.repo['findOne']<Record<string, unknown>>(
        'SELECT * FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1',
        [user.id, activeWorkDate],
      ),
      this.repo.getEventsForDay(user.id, activeWorkDate),
      this.repo['findMany']<Record<string, unknown>>(
        `SELECT DATE_FORMAT(d.work_date, '%Y-%m-%d') AS workDate,
                d.punch_in AS punchIn, d.punch_out AS punchOut,
                d.working_minutes AS workingMinutes, d.break_minutes AS breakMinutes,
                d.late_minutes AS lateMinutes, d.status,
                s.name AS shiftName
         FROM hr_attendance_days d
         LEFT JOIN hr_shifts s ON s.id = d.shift_id
         WHERE d.user_id = ?
         ORDER BY d.work_date DESC LIMIT 15`,
        [user.id],
      ),
    ]);

    return {
      todayDate: activeWorkDate,
      serverTimeUtc: now.toISOString(),
      timezone: this.displayTz,
      shift,
      today: todayRow
        ? {
            id: Number(todayRow.id),
            status: String(todayRow.status),
            punchIn: todayRow.punch_in,
            punchOut: todayRow.punch_out,
            workingMinutes: Number(todayRow.working_minutes ?? 0),
            breakMinutes: Number(todayRow.break_minutes ?? 0),
            lateMinutes: Number(todayRow.late_minutes ?? 0),
            currentState: String(todayRow.current_state ?? 'Off'),
          }
        : null,
      events,
      history,
    };
  }

  async punchIn(user: AuthUser, ipAddress: string, userAgent: string) {
    const now = new Date();
    const local = formatInTz(now, this.displayTz);
    const yesterday = addDaysYmd(local.ymd, -1);

    return withTransaction(async (conn) => {
      const openDay = await this.repo.getOpenAttendanceDay(user.id, conn);
      if (openDay) {
        throw new ConflictException({
          message: 'You already have an open attendance session. Please punch out first.',
          errorCode: 'ALREADY_PUNCHED_IN',
        });
      }

      const shiftToday = await this.repo.getUserShiftForDate(user.id, local.ymd, conn);
      const shiftYesterday = await this.repo.getUserShiftForDate(user.id, yesterday, conn);
      const workDate = resolveWorkDateForPunch(
        local.ymd,
        local.hms,
        yesterday,
        shiftToday,
        shiftYesterday,
      );
      const shift = workDate === yesterday ? shiftYesterday : shiftToday;

      const day = await this.repo.ensureAttendanceDay(user.id, workDate, shift, conn);
      const dayId = Number(day.id);

      await this.repo.insertAttendanceEvent(
        {
          userId: user.id,
          employeeId: user.employeeId,
          workDate,
          eventType: 'IN',
          eventTime: now,
          source: 'MANUAL',
          ipAddress,
          userAgent,
          createdBy: user.id,
        },
        conn,
      );

      const events = await this.repo.getEventsForDay(user.id, workDate, conn);
      const calc = calculateAttendanceSummary({
        workDate,
        shift,
        events,
        breakMinutes: Number(day.break_minutes ?? 0),
        existingStatus: String(day.status ?? ''),
      });

      const firstInSql = calc.firstIn
        ? calc.firstIn.toISOString().slice(0, 19).replace('T', ' ')
        : null;

      await this.repo['execute'](
        `UPDATE hr_attendance_days
         SET punch_in = COALESCE(punch_in, ?),
             current_state = 'Working',
             late_minutes = ?,
             status = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [firstInSql, calc.lateMinutes, calc.status, dayId],
        conn,
      );

      await this.repo.logAttendanceAudit(
        {
          attendanceDayId: dayId,
          userId: user.id,
          workDate,
          action: 'manual_punch_in',
          fieldName: 'punch_in',
          oldValue: null,
          newValue: firstInSql,
          remarks: 'Manual web punch in',
          createdBy: user.id,
          ipAddress,
          userAgent,
        },
        conn,
      );

      return { workDate, punchIn: firstInSql, status: calc.status, source: 'MANUAL' };
    });
  }

  async punchOut(user: AuthUser, ipAddress: string, userAgent: string) {
    const now = new Date();

    return withTransaction(async (conn) => {
      const openDay = await this.repo.getOpenAttendanceDay(user.id, conn);
      if (!openDay) {
        throw new BadRequestException({
          message: 'No open attendance session found. Please punch in first.',
          errorCode: 'NO_OPEN_ATTENDANCE',
        });
      }

      const dayId = Number(openDay.id);
      const workDate = String(openDay.work_date).slice(0, 10);
      const shift = await this.repo.getUserShiftForDate(user.id, workDate, conn);

      await this.repo.insertAttendanceEvent(
        {
          userId: user.id,
          employeeId: user.employeeId,
          workDate,
          eventType: 'OUT',
          eventTime: now,
          source: 'MANUAL',
          ipAddress,
          userAgent,
          createdBy: user.id,
        },
        conn,
      );

      const events = await this.repo.getEventsForDay(user.id, workDate, conn);
      const calc = calculateAttendanceSummary({
        workDate,
        shift,
        events,
        breakMinutes: Number(openDay.break_minutes ?? 0),
        existingStatus: String(openDay.status ?? ''),
      });

      const lastOutSql = calc.lastOut
        ? calc.lastOut.toISOString().slice(0, 19).replace('T', ' ')
        : null;

      await this.repo['execute'](
        `UPDATE hr_attendance_days
         SET punch_out = ?,
             current_state = 'Off',
             working_minutes = ?,
             late_minutes = ?,
             status = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [lastOutSql, calc.workingMinutes, calc.lateMinutes, calc.status, dayId],
        conn,
      );

      await this.repo.logAttendanceAudit(
        {
          attendanceDayId: dayId,
          userId: user.id,
          workDate,
          action: 'manual_punch_out',
          fieldName: 'punch_out',
          oldValue: null,
          newValue: lastOutSql,
          remarks: 'Manual web punch out',
          createdBy: user.id,
          ipAddress,
          userAgent,
        },
        conn,
      );

      return {
        workDate,
        punchOut: lastOutSql,
        workingMinutes: calc.workingMinutes,
        status: calc.status,
        source: 'MANUAL',
      };
    });
  }

  async getSummary(dateYmd?: string) {
    const targetDate = dateYmd || formatInTz(new Date(), this.displayTz).ymd;
    const [empCount, dayStats, bioStats] = await Promise.all([
      this.repo['findOne']<{ total: number }>(
        `SELECT COUNT(*) AS total FROM users
         WHERE is_active = 1 AND (client_id IS NULL OR client_id = 0) AND (vendor_id IS NULL OR vendor_id = 0)`,
      ),
      this.repo['findOne']<Record<string, unknown>>(
        `SELECT
           SUM(CASE WHEN punch_in IS NOT NULL THEN 1 ELSE 0 END) AS presentCount,
           SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS currentlyWorking,
           SUM(CASE WHEN punch_in IS NOT NULL AND punch_out IS NULL THEN 1 ELSE 0 END) AS notPunchedOut,
           SUM(CASE WHEN late_minutes > 0 THEN 1 ELSE 0 END) AS lateArrivals,
           SUM(CASE WHEN status IN ('Paid Leave', 'Unpaid Leave') THEN 1 ELSE 0 END) AS onLeave
         FROM hr_attendance_days
         WHERE work_date = ?`,
        [targetDate],
      ),
      this.repo['findOne']<Record<string, unknown>>(
        `SELECT COUNT(*) AS totalDevices,
                SUM(CASE WHEN connection_status = 'ONLINE' THEN 1 ELSE 0 END) AS onlineDevices
         FROM hr_biometric_devices WHERE is_active = 1`,
      ),
    ]);

    const totalEmployees = Number(empCount?.total ?? 0);
    const presentToday = Number(dayStats?.presentCount ?? 0);
    const onLeave = Number(dayStats?.onLeave ?? 0);

    return {
      date: targetDate,
      totalEmployees,
      presentToday,
      absentToday: Math.max(0, totalEmployees - presentToday - onLeave),
      currentlyWorking: Number(dayStats?.currentlyWorking ?? 0),
      notPunchedOut: Number(dayStats?.notPunchedOut ?? 0),
      lateArrivals: Number(dayStats?.lateArrivals ?? 0),
      onLeave,
      biometric: {
        totalDevices: Number(bioStats?.totalDevices ?? 0),
        onlineDevices: Number(bioStats?.onlineDevices ?? 0),
      },
    };
  }

  async listDirectory(params: {
    date?: string;
    department?: string;
    status?: string;
    source?: string;
    page?: number;
    perPage?: number;
  }) {
    const page = Math.max(1, Number(params.page || 1));
    const perPage = Math.min(100, Math.max(1, Number(params.perPage || 25)));
    const offset = (page - 1) * perPage;
    const workDate = params.date || formatInTz(new Date(), this.displayTz).ymd;

    const where: string[] = [
      'u.is_active = 1',
      '(u.client_id IS NULL OR u.client_id = 0)',
      '(u.vendor_id IS NULL OR u.vendor_id = 0)',
    ];
    const sqlParams: unknown[] = [workDate];

    if (params.department) {
      where.push('u.department = ?');
      sqlParams.push(params.department);
    }
    if (params.status) {
      where.push("COALESCE(d.status, 'Absent') = ?");
      sqlParams.push(params.status);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;

    const rows = await this.repo['findMany']<Record<string, unknown>>(
      `SELECT u.id AS userId, u.employee_id AS employeeId, u.full_name AS fullName,
              u.department, u.job_title AS designation,
              s.name AS shiftName,
              d.punch_in AS punchIn, d.punch_out AS punchOut,
              COALESCE(d.working_minutes, 0) AS workingMinutes,
              COALESCE(d.break_minutes, 0) AS breakMinutes,
              COALESCE(d.late_minutes, 0) AS lateMinutes,
              COALESCE(d.status, 'Absent') AS status,
              (SELECT GROUP_CONCAT(DISTINCT ev.source)
               FROM hr_attendance_events ev
               WHERE ev.user_id = u.id AND ev.work_date = ?) AS sources
       FROM users u
       LEFT JOIN hr_attendance_days d ON d.user_id = u.id AND d.work_date = ?
       LEFT JOIN hr_shifts s ON s.id = d.shift_id
       ${whereSql}
       ORDER BY u.full_name ASC
       LIMIT ? OFFSET ?`,
      [workDate, ...sqlParams, perPage, offset],
    );

    return { date: workDate, items: rows, page, perPage };
  }

  async submitCorrection(
    user: AuthUser,
    body: {
      workDate: string;
      correctionType: string;
      requestedPunchIn?: string;
      requestedPunchOut?: string;
      reason: string;
    },
  ) {
    if (!body.reason || body.reason.trim().length < 3) {
      throw new BadRequestException({ message: 'Correction reason is required', errorCode: 'VALIDATION_ERROR' });
    }
    const day = await this.repo['findOne']<{ id: number }>(
      'SELECT id FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1',
      [user.id, body.workDate],
    );
    const res = await this.repo['execute'](
      `INSERT INTO hr_attendance_correction_requests
        (user_id, work_date, attendance_day_id, correction_type, requested_punch_in, requested_punch_out, reason, status, requested_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`,
      [
        user.id,
        body.workDate,
        day?.id ?? null,
        body.correctionType,
        body.requestedPunchIn || null,
        body.requestedPunchOut || null,
        body.reason.trim(),
        user.id,
      ],
    );
    return { id: Number(res.insertId), status: 'Pending' };
  }

  async listCorrections(user: AuthUser, status?: string) {
    const isAdminOrHr =
      normalizeRole(user.role) === 'admin' ||
      user.permissions.includes('*') ||
      user.permissions.includes('hr.attendance_admin');

    const where: string[] = [];
    const params: unknown[] = [];
    if (!isAdminOrHr) {
      where.push('c.user_id = ?');
      params.push(user.id);
    }
    if (status) {
      where.push('c.status = ?');
      params.push(status);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return this.repo['findMany']<Record<string, unknown>>(
      `SELECT c.*, u.full_name AS employeeName, u.employee_id AS employeeId
       FROM hr_attendance_correction_requests c
       JOIN users u ON u.id = c.user_id
       ${whereSql}
       ORDER BY c.id DESC LIMIT 100`,
      params,
    );
  }

  async reviewCorrection(
    id: number,
    decision: 'Approved' | 'Rejected',
    reviewNotes: string | undefined,
    actor: AuthUser,
  ) {
    return withTransaction(async (conn) => {
      const reqRow = await this.repo['findOne']<Record<string, unknown>>(
        'SELECT * FROM hr_attendance_correction_requests WHERE id = ? LIMIT 1',
        [id],
        conn,
      );
      if (!reqRow) {
        throw new NotFoundException({ message: 'Correction request not found', errorCode: 'NOT_FOUND' });
      }
      if (String(reqRow.status) !== 'Pending') {
        throw new BadRequestException({ message: 'Only pending corrections can be reviewed', errorCode: 'INVALID_STATUS' });
      }

      const targetUserId = Number(reqRow.user_id);
      const workDate = String(reqRow.work_date).slice(0, 10);

      await this.repo['execute'](
        `UPDATE hr_attendance_correction_requests
         SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_notes = ?
         WHERE id = ?`,
        [decision, actor.id, reviewNotes || null, id],
        conn,
      );

      if (decision === 'Approved') {
        const shift = await this.repo.getUserShiftForDate(targetUserId, workDate, conn);
        const day = await this.repo.ensureAttendanceDay(targetUserId, workDate, shift, conn);
        const dayId = Number(day.id);

        if (reqRow.requested_punch_in) {
          await this.repo.insertAttendanceEvent(
            {
              userId: targetUserId,
              employeeId: null,
              workDate,
              eventType: 'IN',
              eventTime: new Date(String(reqRow.requested_punch_in)),
              source: 'CORRECTION',
              createdBy: actor.id,
            },
            conn,
          );
        }
        if (reqRow.requested_punch_out) {
          await this.repo.insertAttendanceEvent(
            {
              userId: targetUserId,
              employeeId: null,
              workDate,
              eventType: 'OUT',
              eventTime: new Date(String(reqRow.requested_punch_out)),
              source: 'CORRECTION',
              createdBy: actor.id,
            },
            conn,
          );
        }

        const events: AttendanceEventRecord[] = await this.repo.getEventsForDay(
          targetUserId,
          workDate,
          conn,
        );
        const calc = calculateAttendanceSummary({
          workDate,
          shift,
          events,
          breakMinutes: Number(day.break_minutes ?? 0),
          existingStatus: String(day.status ?? ''),
        });

        await this.repo['execute'](
          `UPDATE hr_attendance_days
           SET punch_in = COALESCE(?, punch_in),
               punch_out = COALESCE(?, punch_out),
               working_minutes = ?,
               late_minutes = ?,
               status = ?,
               updated_at = NOW()
           WHERE id = ?`,
          [
            calc.firstIn ? calc.firstIn.toISOString().slice(0, 19).replace('T', ' ') : null,
            calc.lastOut ? calc.lastOut.toISOString().slice(0, 19).replace('T', ' ') : null,
            calc.workingMinutes,
            calc.lateMinutes,
            calc.status,
            dayId,
          ],
          conn,
        );

        await this.repo.logAttendanceAudit(
          {
            attendanceDayId: dayId,
            userId: targetUserId,
            workDate,
            action: 'correction_approved',
            fieldName: 'status',
            oldValue: String(day.status),
            newValue: calc.status,
            remarks: String(reqRow.reason),
            createdBy: actor.id,
          },
          conn,
        );
      }

      return { id, status: decision };
    });
  }

  async getEmployeeAttendance(employeeUserId: number, actor: AuthUser) {
    const isPrivileged =
      normalizeRole(actor.role) === 'admin' ||
      actor.permissions.includes('*') ||
      actor.permissions.includes('hr.attendance_admin') ||
      actor.permissions.includes('hr.access');
    if (!isPrivileged && actor.id !== employeeUserId) {
      throw new ForbiddenException({ message: 'Access denied', errorCode: 'FORBIDDEN' });
    }
    return this.repo['findMany']<Record<string, unknown>>(
      `SELECT DATE_FORMAT(d.work_date, '%Y-%m-%d') AS workDate,
              d.punch_in AS punchIn, d.punch_out AS punchOut,
              d.working_minutes AS workingMinutes, d.break_minutes AS breakMinutes,
              d.late_minutes AS lateMinutes, d.status, s.name AS shiftName
       FROM hr_attendance_days d
       LEFT JOIN hr_shifts s ON s.id = d.shift_id
       WHERE d.user_id = ?
       ORDER BY d.work_date DESC LIMIT 60`,
      [employeeUserId],
    );
  }
}
