import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { calculateAttendanceSummary } from '../attendance/attendance.calculator';
import { AttendanceRepository } from '../attendance/attendance.repository';
import { encryptDevicePassword } from './biometric.crypto';

export interface IncomingBiometricEvent {
  externalEventId: string;
  deviceUserId: string;
  eventTime: string; // ISO or YYYY-MM-DD HH:mm:ss
  direction: 'IN' | 'OUT' | 'UNKNOWN';
  verifyMode?: string;
  rawPayload?: Record<string, unknown>;
}

@Injectable()
export class BiometricService extends BaseRepository {
  constructor(private readonly attendanceRepo: AttendanceRepository) {
    super();
  }

  listDevices() {
    // NEVER return password_encrypted to frontend!
    return this.findMany<Record<string, unknown>>(
      `SELECT id, name, model, serial_number AS serialNumber, ip_address AS ipAddress,
              port, protocol, username, location, sync_interval_sec AS syncIntervalSec,
              is_active AS isActive, connection_status AS connectionStatus,
              last_sync_at AS lastSyncAt, last_event_at AS lastEventAt, last_error AS lastError
       FROM hr_biometric_devices
       ORDER BY id ASC`,
    );
  }

  async createDevice(
    input: {
      name: string;
      model: string;
      serialNumber?: string;
      ipAddress: string;
      port: number;
      protocol: 'http' | 'https';
      username: string;
      password: string;
      location?: string;
      syncIntervalSec: number;
      isActive: boolean;
    },
    actor: AuthUser,
  ) {
    const encrypted = encryptDevicePassword(input.password);
    try {
      const res = await this.execute(
        `INSERT INTO hr_biometric_devices
          (name, model, serial_number, ip_address, port, protocol, username, password_encrypted, location, sync_interval_sec, is_active, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.name,
          input.model,
          input.serialNumber || null,
          input.ipAddress,
          input.port,
          input.protocol,
          input.username,
          encrypted,
          input.location || null,
          input.syncIntervalSec,
          input.isActive ? 1 : 0,
          actor.id,
        ],
      );
      return { id: Number(res.insertId), name: input.name, ipAddress: input.ipAddress };
    } catch {
      throw new ConflictException({
        message: 'A biometric device with this IP and port already exists',
        errorCode: 'DUPLICATE_DEVICE',
      });
    }
  }

  async updateDevice(
    id: number,
    input: Partial<{
      name: string;
      model: string;
      serialNumber: string;
      ipAddress: string;
      port: number;
      protocol: 'http' | 'https';
      username: string;
      password: string;
      location: string;
      syncIntervalSec: number;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.findOne<Record<string, unknown>>(
      'SELECT * FROM hr_biometric_devices WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) throw new NotFoundException({ message: 'Device not found', errorCode: 'NOT_FOUND' });

    const passwordEncrypted = input.password
      ? encryptDevicePassword(input.password)
      : existing.password_encrypted;

    await this.execute(
      `UPDATE hr_biometric_devices
       SET name = ?, model = ?, serial_number = ?, ip_address = ?, port = ?,
           protocol = ?, username = ?, password_encrypted = ?, location = ?,
           sync_interval_sec = ?, is_active = ?
       WHERE id = ?`,
      [
        input.name ?? existing.name,
        input.model ?? existing.model,
        input.serialNumber !== undefined ? input.serialNumber : existing.serial_number,
        input.ipAddress ?? existing.ip_address,
        input.port ?? existing.port,
        input.protocol ?? existing.protocol,
        input.username ?? existing.username,
        passwordEncrypted,
        input.location !== undefined ? input.location : existing.location,
        input.syncIntervalSec ?? existing.sync_interval_sec,
        input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.is_active,
        id,
      ],
    );
    return { id, updated: true };
  }

  async getDeviceStatusDashboard() {
    const [devStats, rawStats, recentLogs] = await Promise.all([
      this.findOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS totalDevices,
                SUM(CASE WHEN connection_status = 'ONLINE' THEN 1 ELSE 0 END) AS onlineDevices,
                SUM(CASE WHEN connection_status = 'OFFLINE' THEN 1 ELSE 0 END) AS offlineDevices,
                MAX(last_sync_at) AS lastSynchronization
         FROM hr_biometric_devices WHERE is_active = 1`,
      ),
      this.findOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS eventsToday,
                SUM(CASE WHEN processing_status = 'FAILED' THEN 1 ELSE 0 END) AS failedEvents,
                SUM(CASE WHEN processing_status = 'UNMAPPED' THEN 1 ELSE 0 END) AS unmappedUsers,
                SUM(CASE WHEN processing_status = 'DUPLICATE' THEN 1 ELSE 0 END) AS duplicateEvents,
                SUM(CASE WHEN processing_status = 'PENDING' THEN 1 ELSE 0 END) AS pendingEvents
         FROM hr_biometric_raw_events
         WHERE DATE(created_at) = CURDATE()`,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT l.*, d.name AS deviceName
         FROM hr_biometric_sync_logs l
         JOIN hr_biometric_devices d ON d.id = l.device_id
         ORDER BY l.id DESC LIMIT 20`,
      ),
    ]);

    return {
      totalDevices: Number(devStats?.totalDevices ?? 0),
      onlineDevices: Number(devStats?.onlineDevices ?? 0),
      offlineDevices: Number(devStats?.offlineDevices ?? 0),
      lastSynchronization: devStats?.lastSynchronization ?? null,
      eventsToday: Number(rawStats?.eventsToday ?? 0),
      failedEvents: Number(rawStats?.failedEvents ?? 0),
      unmappedUsers: Number(rawStats?.unmappedUsers ?? 0),
      duplicateEvents: Number(rawStats?.duplicateEvents ?? 0),
      pendingEvents: Number(rawStats?.pendingEvents ?? 0),
      recentLogs,
    };
  }

  listMappings(deviceId?: number) {
    const where = deviceId ? 'WHERE m.device_id = ?' : '';
    const params = deviceId ? [deviceId] : [];
    return this.findMany<Record<string, unknown>>(
      `SELECT m.id, m.device_id AS deviceId, d.name AS deviceName,
              m.device_user_id AS deviceUserId, m.user_id AS userId,
              u.employee_id AS employeeId, u.full_name AS employeeName,
              m.is_active AS isActive
       FROM hr_biometric_employee_mappings m
       JOIN hr_biometric_devices d ON d.id = m.device_id
       JOIN users u ON u.id = m.user_id
       ${where}
       ORDER BY d.name ASC, m.device_user_id ASC`,
      params,
    );
  }

  async upsertMapping(deviceId: number, deviceUserId: string, userId: number, actor: AuthUser) {
    await this.execute(
      `INSERT INTO hr_biometric_employee_mappings (device_id, device_user_id, user_id, is_active, mapped_by)
       VALUES (?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), is_active = 1, mapped_by = VALUES(mapped_by)`,
      [deviceId, deviceUserId.trim(), userId, actor.id],
    );
    return { deviceId, deviceUserId, userId };
  }

  async deleteMapping(id: number) {
    await this.execute('DELETE FROM hr_biometric_employee_mappings WHERE id = ?', [id]);
    return { deleted: true };
  }

  /**
   * Central biometric event ingestion pipeline used by the biometric-connector service.
   * Preserves raw events, prevents duplicates, flags unmapped device users,
   * and feeds the same attendance engine as manual punches.
   */
  async ingestEvents(deviceId: number, events: IncomingBiometricEvent[]) {
    const startedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    let processed = 0;
    let duplicate = 0;
    let unmapped = 0;

    for (const ev of events) {
      await withTransaction(async (conn) => {
        const existingRaw = await this.findOne<{ id: number }>(
          'SELECT id FROM hr_biometric_raw_events WHERE device_id = ? AND external_event_id = ? LIMIT 1',
          [deviceId, ev.externalEventId],
          conn,
        );
        if (existingRaw) {
          duplicate++;
          return;
        }

        const mapping = await this.findOne<{ user_id: number }>(
          'SELECT user_id FROM hr_biometric_employee_mappings WHERE device_id = ? AND device_user_id = ? AND is_active = 1 LIMIT 1',
          [deviceId, ev.deviceUserId],
          conn,
        );

        const eventDt = new Date(ev.eventTime);
        const eventSql = eventDt.toISOString().slice(0, 19).replace('T', ' ');
        const status = mapping ? 'PROCESSED' : 'UNMAPPED';

        const rawRes = await this.execute(
          `INSERT INTO hr_biometric_raw_events
            (device_id, external_event_id, device_user_id, event_time, direction_raw, verify_mode, payload_json, processing_status, processed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            deviceId,
            ev.externalEventId,
            ev.deviceUserId,
            eventSql,
            ev.direction,
            ev.verifyMode || null,
            ev.rawPayload ? JSON.stringify(ev.rawPayload) : null,
            status,
          ],
          conn,
        );
        const rawEventId = Number(rawRes.insertId);

        if (!mapping) {
          unmapped++;
          return;
        }

        const userId = Number(mapping.user_id);
        const workDate = eventSql.slice(0, 10);
        const shift = await this.attendanceRepo.getUserShiftForDate(userId, workDate, conn);
        const day = await this.attendanceRepo.ensureAttendanceDay(userId, workDate, shift, conn);
        const dayId = Number(day.id);

        const eventType: 'IN' | 'OUT' = ev.direction === 'OUT' ? 'OUT' : 'IN';
        await this.attendanceRepo.insertAttendanceEvent(
          {
            userId,
            employeeId: null,
            workDate,
            eventType,
            eventTime: eventDt,
            source: 'BIOMETRIC',
            deviceId,
            externalEventId: ev.externalEventId,
            rawEventId,
          },
          conn,
        );

        const dayEvents = await this.attendanceRepo.getEventsForDay(userId, workDate, conn);
        const calc = calculateAttendanceSummary({
          workDate,
          shift,
          events: dayEvents,
          breakMinutes: Number(day.break_minutes ?? 0),
          existingStatus: String(day.status ?? ''),
        });

        await this.execute(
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
        processed++;
      });
    }

    await this.execute(
      `INSERT INTO hr_biometric_sync_logs
        (device_id, status, events_fetched, events_processed, events_duplicate, events_unmapped, started_at, finished_at)
       VALUES (?, 'SUCCESS', ?, ?, ?, ?, ?, NOW())`,
      [deviceId, events.length, processed, duplicate, unmapped, startedAt],
    );

    await this.execute(
      `UPDATE hr_biometric_devices
       SET connection_status = 'ONLINE', last_sync_at = NOW(), last_error = NULL
       WHERE id = ?`,
      [deviceId],
    );

    return { fetched: events.length, processed, duplicate, unmapped };
  }
}
