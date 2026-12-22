import { Injectable } from '@nestjs/common';
import { BaseRepository, type PoolConnection } from '@dfbridge/database';
import type { AttendanceEventRecord, ShiftDefinition } from './attendance.calculator';

@Injectable()
export class AttendanceRepository extends BaseRepository {
  async getUserShiftForDate(
    userId: number,
    workDate: string,
    conn?: PoolConnection,
  ): Promise<ShiftDefinition | null> {
    // 1. User-specific effective-dated shift assignment
    const userRow = await this.findOne<Record<string, unknown>>(
      `SELECT s.id, s.name, s.start_time, s.end_time, s.grace_minutes,
              COALESCE(m.late_threshold_minutes, s.grace_minutes) AS late_threshold,
              COALESCE(m.early_departure_threshold_minutes, 15) AS early_threshold,
              COALESCE(m.working_hours_minutes, 465) AS working_hours,
              COALESCE(m.is_overnight, CASE WHEN s.end_time <= s.start_time THEN 1 ELSE 0 END) AS is_overnight
       FROM hr_user_shift_assignments a
       JOIN hr_shifts s ON s.id = a.shift_id AND s.active = 1
       LEFT JOIN hr_shift_metadata m ON m.shift_id = s.id
       WHERE a.user_id = ? AND a.effective_date <= ?
       ORDER BY a.effective_date DESC, a.id DESC
       LIMIT 1`,
      [userId, workDate],
      conn,
    );
    if (userRow) return this.mapShift(userRow);

    // 2. Team-level shift assignment fallback
    const teamRow = await this.findOne<Record<string, unknown>>(
      `SELECT s.id, s.name, s.start_time, s.end_time, s.grace_minutes,
              COALESCE(m.late_threshold_minutes, s.grace_minutes) AS late_threshold,
              COALESCE(m.early_departure_threshold_minutes, 15) AS early_threshold,
              COALESCE(m.working_hours_minutes, 465) AS working_hours,
              COALESCE(m.is_overnight, CASE WHEN s.end_time <= s.start_time THEN 1 ELSE 0 END) AS is_overnight
       FROM team_members tm
       JOIN hr_team_shift_assignments tsa ON tsa.team_id = tm.team_id
       JOIN hr_shifts s ON s.id = tsa.shift_id AND s.active = 1
       LEFT JOIN hr_shift_metadata m ON m.shift_id = s.id
       WHERE tm.user_id = ? AND tsa.effective_date <= ?
       ORDER BY tsa.effective_date DESC, tsa.id DESC
       LIMIT 1`,
      [userId, workDate],
      conn,
    );
    if (teamRow) return this.mapShift(teamRow);

    // 3. Default General / first active shift
    const defRow = await this.findOne<Record<string, unknown>>(
      `SELECT s.id, s.name, s.start_time, s.end_time, s.grace_minutes,
              COALESCE(m.late_threshold_minutes, s.grace_minutes) AS late_threshold,
              COALESCE(m.early_departure_threshold_minutes, 15) AS early_threshold,
              COALESCE(m.working_hours_minutes, 465) AS working_hours,
              COALESCE(m.is_overnight, CASE WHEN s.end_time <= s.start_time THEN 1 ELSE 0 END) AS is_overnight
       FROM hr_shifts s
       LEFT JOIN hr_shift_metadata m ON m.shift_id = s.id
       WHERE s.active = 1
       ORDER BY CASE WHEN s.name = 'General' THEN 0 ELSE 1 END, s.id ASC
       LIMIT 1`,
      [],
      conn,
    );
    return defRow ? this.mapShift(defRow) : null;
  }

  private mapShift(r: Record<string, unknown>): ShiftDefinition {
    return {
      id: Number(r.id),
      name: String(r.name),
      startTime: String(r.start_time),
      endTime: String(r.end_time),
      graceMinutes: Number(r.grace_minutes ?? 10),
      isOvernight: Number(r.is_overnight) === 1,
      lateThresholdMinutes: Number(r.late_threshold ?? 10),
      earlyDepartureThresholdMinutes: Number(r.early_threshold ?? 15),
      workingHoursMinutes: Number(r.working_hours ?? 465),
    };
  }

  async ensureAttendanceDay(
    userId: number,
    workDate: string,
    shift: ShiftDefinition | null,
    conn?: PoolConnection,
  ): Promise<Record<string, unknown>> {
    await this.execute(
      `INSERT IGNORE INTO hr_attendance_days
        (user_id, work_date, current_state, break_minutes, working_minutes, status, shift_id, shift_start_time, shift_end_time, grace_minutes, created_at)
       VALUES (?, ?, 'Off', 0, 0, 'Absent', ?, ?, ?, ?, NOW())`,
      [
        userId,
        workDate,
        shift?.id ?? null,
        shift?.startTime ?? null,
        shift?.endTime ?? null,
        shift?.graceMinutes ?? 10,
      ],
      conn,
    );
    const row = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM hr_attendance_days WHERE user_id = ? AND work_date = ? LIMIT 1',
      [userId, workDate],
      conn,
    );
    return row!;
  }

  async getEventsForDay(
    userId: number,
    workDate: string,
    conn?: PoolConnection,
  ): Promise<AttendanceEventRecord[]> {
    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT event_type, event_time, source
       FROM hr_attendance_events
       WHERE user_id = ? AND work_date = ?
       ORDER BY event_time ASC, id ASC`,
      [userId, workDate],
      conn,
    );
    return rows.map((r) => ({
      eventType: String(r.event_type) as 'IN' | 'OUT',
      eventTime: new Date(String(r.event_time)),
      source: String(r.source) as 'MANUAL' | 'BIOMETRIC' | 'CORRECTION',
    }));
  }

  async getOpenAttendanceDay(userId: number, conn?: PoolConnection) {
    return this.findOne<Record<string, unknown>>(
      `SELECT * FROM hr_attendance_days
       WHERE user_id = ? AND punch_in IS NOT NULL AND punch_out IS NULL
       ORDER BY work_date DESC LIMIT 1`,
      [userId],
      conn,
    );
  }

  async insertAttendanceEvent(
    data: {
      userId: number;
      employeeId: string | null;
      workDate: string;
      eventType: 'IN' | 'OUT';
      eventTime: Date;
      source: 'MANUAL' | 'BIOMETRIC' | 'CORRECTION';
      deviceId?: number | null;
      externalEventId?: string | null;
      rawEventId?: number | null;
      ipAddress?: string | null;
      userAgent?: string | null;
      createdBy?: number | null;
    },
    conn?: PoolConnection,
  ): Promise<number> {
    const res = await this.execute(
      `INSERT INTO hr_attendance_events
        (user_id, employee_id, work_date, event_type, event_time, source, device_id, external_event_id, raw_event_id, ip_address, user_agent, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.userId,
        data.employeeId,
        data.workDate,
        data.eventType,
        data.eventTime.toISOString().slice(0, 19).replace('T', ' '),
        data.source,
        data.deviceId ?? null,
        data.externalEventId ?? null,
        data.rawEventId ?? null,
        data.ipAddress ?? null,
        data.userAgent ? data.userAgent.slice(0, 250) : null,
        data.createdBy ?? null,
      ],
      conn,
    );
    return Number(res.insertId);
  }

  async logAttendanceAudit(
    data: {
      attendanceDayId: number;
      userId: number;
      workDate: string;
      action: string;
      fieldName?: string | null;
      oldValue?: string | null;
      newValue?: string | null;
      remarks?: string | null;
      createdBy: number;
      ipAddress?: string | null;
      userAgent?: string | null;
    },
    conn?: PoolConnection,
  ): Promise<void> {
    await this.execute(
      `INSERT INTO hr_attendance_audit_logs
        (attendance_day_id, user_id, work_date, action, field_name, old_value, new_value, remarks, created_by, ip_address, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        data.attendanceDayId,
        data.userId,
        data.workDate,
        data.action,
        data.fieldName ?? null,
        data.oldValue ?? null,
        data.newValue ?? null,
        data.remarks ?? null,
        data.createdBy,
        data.ipAddress ?? null,
        data.userAgent ?? null,
      ],
      conn,
    );
  }
}
