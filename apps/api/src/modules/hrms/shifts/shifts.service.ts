import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';

@Injectable()
export class ShiftsService extends BaseRepository {
  listShifts() {
    return this.findMany<Record<string, unknown>>(
      `SELECT s.id, s.name, s.start_time AS startTime, s.end_time AS endTime,
              s.grace_minutes AS graceMinutes, s.active,
              m.shift_code AS shiftCode,
              COALESCE(m.break_duration_minutes, 60) AS breakDurationMinutes,
              COALESCE(m.late_threshold_minutes, s.grace_minutes) AS lateThresholdMinutes,
              COALESCE(m.early_departure_threshold_minutes, 15) AS earlyDepartureThresholdMinutes,
              COALESCE(m.working_hours_minutes, 465) AS workingHoursMinutes,
              m.weekly_offs_json AS weeklyOffs,
              COALESCE(m.is_overnight, CASE WHEN s.end_time <= s.start_time THEN 1 ELSE 0 END) AS isOvernight
       FROM hr_shifts s
       LEFT JOIN hr_shift_metadata m ON m.shift_id = s.id
       ORDER BY s.id ASC`,
    );
  }

  async createShift(input: {
    name: string;
    shiftCode?: string;
    startTime: string;
    endTime: string;
    graceMinutes: number;
    breakDurationMinutes: number;
    lateThresholdMinutes: number;
    earlyDepartureThresholdMinutes: number;
    workingHoursMinutes: number;
    weeklyOffs: number[];
    active: boolean;
  }) {
    const isOvernight = input.endTime <= input.startTime ? 1 : 0;
    return withTransaction(async (conn) => {
      try {
        const res = await this.execute(
          `INSERT INTO hr_shifts (name, start_time, end_time, grace_minutes, active, created_at)
           VALUES (?, ?, ?, ?, ?, NOW())`,
          [input.name, input.startTime, input.endTime, input.graceMinutes, input.active ? 1 : 0],
          conn,
        );
        const shiftId = Number(res.insertId);
        await this.execute(
          `INSERT INTO hr_shift_metadata
            (shift_id, shift_code, break_duration_minutes, late_threshold_minutes, early_departure_threshold_minutes, working_hours_minutes, weekly_offs_json, is_overnight)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            shiftId,
            input.shiftCode || input.name.toUpperCase().replace(/\s+/g, '_').slice(0, 32),
            input.breakDurationMinutes,
            input.lateThresholdMinutes,
            input.earlyDepartureThresholdMinutes,
            input.workingHoursMinutes,
            JSON.stringify(input.weeklyOffs),
            isOvernight,
          ],
          conn,
        );
        return { id: shiftId, ...input, isOvernight: isOvernight === 1 };
      } catch {
        throw new ConflictException({ message: 'Shift name already exists', errorCode: 'DUPLICATE_SHIFT' });
      }
    });
  }

  async updateShift(
    id: number,
    input: Partial<{
      name: string;
      shiftCode: string;
      startTime: string;
      endTime: string;
      graceMinutes: number;
      breakDurationMinutes: number;
      lateThresholdMinutes: number;
      earlyDepartureThresholdMinutes: number;
      workingHoursMinutes: number;
      weeklyOffs: number[];
      active: boolean;
    }>,
  ) {
    const existing = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM hr_shifts WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException({ message: 'Shift not found', errorCode: 'NOT_FOUND' });

    const startTime = input.startTime ?? String(existing.start_time);
    const endTime = input.endTime ?? String(existing.end_time);
    const isOvernight = endTime <= startTime ? 1 : 0;

    await withTransaction(async (conn) => {
      await this.execute(
        `UPDATE hr_shifts
         SET name = ?, start_time = ?, end_time = ?, grace_minutes = ?, active = ?, updated_at = NOW()
         WHERE id = ?`,
        [
          input.name ?? existing.name,
          startTime,
          endTime,
          input.graceMinutes ?? existing.grace_minutes,
          input.active !== undefined ? (input.active ? 1 : 0) : existing.active,
          id,
        ],
        conn,
      );
      await this.execute(
        `INSERT INTO hr_shift_metadata
          (shift_id, shift_code, break_duration_minutes, late_threshold_minutes, early_departure_threshold_minutes, working_hours_minutes, weekly_offs_json, is_overnight)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           shift_code = COALESCE(VALUES(shift_code), shift_code),
           break_duration_minutes = VALUES(break_duration_minutes),
           late_threshold_minutes = VALUES(late_threshold_minutes),
           early_departure_threshold_minutes = VALUES(early_departure_threshold_minutes),
           working_hours_minutes = VALUES(working_hours_minutes),
           weekly_offs_json = COALESCE(VALUES(weekly_offs_json), weekly_offs_json),
           is_overnight = VALUES(is_overnight)`,
        [
          id,
          input.shiftCode ?? null,
          input.breakDurationMinutes ?? 60,
          input.lateThresholdMinutes ?? Number(existing.grace_minutes ?? 10),
          input.earlyDepartureThresholdMinutes ?? 15,
          input.workingHoursMinutes ?? 465,
          input.weeklyOffs ? JSON.stringify(input.weeklyOffs) : null,
          isOvernight,
        ],
        conn,
      );
    });

    return { id, updated: true };
  }

  listAssignments() {
    return this.findMany<Record<string, unknown>>(
      `SELECT a.id, a.user_id AS userId, u.full_name AS employeeName, u.employee_id AS employeeId,
              a.shift_id AS shiftId, s.name AS shiftName,
              DATE_FORMAT(a.effective_date, '%Y-%m-%d') AS effectiveDate
       FROM hr_user_shift_assignments a
       JOIN users u ON u.id = a.user_id
       JOIN hr_shifts s ON s.id = a.shift_id
       ORDER BY a.effective_date DESC, u.full_name ASC`,
    );
  }

  async assignEmployeeShift(userId: number, shiftId: number, effectiveDate: string) {
    await this.execute(
      `INSERT INTO hr_user_shift_assignments (user_id, shift_id, effective_date, created_at)
       VALUES (?, ?, ?, NOW())`,
      [userId, shiftId, effectiveDate],
    );
    return { userId, shiftId, effectiveDate };
  }

  async assignTeamShift(teamId: number, shiftId: number, effectiveDate: string, actorUserId: number) {
    await this.execute(
      `INSERT INTO hr_team_shift_assignments (team_id, shift_id, effective_date, assigned_by)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE shift_id = VALUES(shift_id), assigned_by = VALUES(assigned_by)`,
      [teamId, shiftId, effectiveDate, actorUserId],
    );
    return { teamId, shiftId, effectiveDate };
  }
}
