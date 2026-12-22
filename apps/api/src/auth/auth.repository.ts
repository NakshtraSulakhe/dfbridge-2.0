import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@dfbridge/database';

export interface DbUserRow {
  id: number;
  username: string;
  email: string;
  password: string;
  full_name: string | null;
  role: string;
  employee_id: string | null;
  department: string | null;
  job_title: string | null;
  client_id: number | null;
  vendor_id: number | null;
  profile_pic: string | null;
  is_active: number;
  is_locked: number | null;
  locked_until: string | null;
}

interface AttemptsRow {
  attempts: number;
}

interface SettingRow {
  setting_key: string;
  setting_value: string | null;
}

interface IpAccessRow {
  mode: string | null;
  allowed_ips: string | null;
}

@Injectable()
export class AuthRepository extends BaseRepository {
  async countRecentLoginAttempts(ip: string, username: string, windowMinutes = 15): Promise<number> {
    const row = await this.findOne<AttemptsRow>(
      'SELECT COUNT(*) AS attempts FROM login_attempts WHERE ip_address = ? AND username = ? AND attempt_time > DATE_SUB(NOW(), INTERVAL ? MINUTE)',
      [ip, username, windowMinutes],
    );
    return Number(row?.attempts ?? 0);
  }

  async recordFailedLoginAttempt(ip: string, username: string): Promise<void> {
    await this.execute(
      'INSERT INTO login_attempts (ip_address, username, attempt_time) VALUES (?, ?, NOW())',
      [ip, username],
    );
  }

  async clearLoginAttempts(ip: string, username: string): Promise<void> {
    await this.execute(
      'DELETE FROM login_attempts WHERE ip_address = ? AND username = ?',
      [ip, username],
    );
  }

  async findActiveUserByUsername(username: string): Promise<DbUserRow | null> {
    return this.findOne<DbUserRow>(
      `SELECT id, username, email, password, full_name, role, employee_id, department,
              job_title, client_id, vendor_id, profile_pic, is_active, is_locked, locked_until
       FROM users
       WHERE username = ? AND is_active = 1
       LIMIT 1`,
      [username],
    );
  }

  async findActiveUserById(userId: number): Promise<DbUserRow | null> {
    return this.findOne<DbUserRow>(
      `SELECT id, username, email, password, full_name, role, employee_id, department,
              job_title, client_id, vendor_id, profile_pic, is_active, is_locked, locked_until
       FROM users
       WHERE id = ? AND is_active = 1
       LIMIT 1`,
      [userId],
    );
  }

  async unlockExpiredAccount(userId: number): Promise<void> {
    await this.execute(
      'UPDATE users SET is_locked = 0, locked_until = NULL WHERE id = ?',
      [userId],
    );
  }

  async createUserSession(userId: number, ip: string, userAgent: string): Promise<number> {
    const res = await this.execute(
      'INSERT INTO user_sessions (user_id, ip_address, user_agent, login_time) VALUES (?, ?, ?, NOW())',
      [userId, ip, userAgent.slice(0, 255)],
    );
    return Number(res.insertId || 0);
  }

  async closeUserSession(sessionId: number, userId: number): Promise<void> {
    if (sessionId > 0) {
      await this.execute(
        'UPDATE user_sessions SET logout_time = NOW() WHERE id = ? AND user_id = ?',
        [sessionId, userId],
      );
      return;
    }
    await this.execute(
      'UPDATE user_sessions SET logout_time = NOW() WHERE user_id = ? AND logout_time IS NULL ORDER BY login_time DESC LIMIT 1',
      [userId],
    );
  }

  async isSessionActive(sessionId: number): Promise<boolean> {
    if (sessionId <= 0) return false;
    const row = await this.findOne<{ logout_time: string | null }>(
      'SELECT logout_time FROM user_sessions WHERE id = ? LIMIT 1',
      [sessionId],
    );
    return !!row && row.logout_time === null;
  }

  async getIpAccessSettings(): Promise<Record<string, string>> {
    const rows = await this.findMany<SettingRow>(
      `SELECT setting_key, setting_value FROM app_settings
       WHERE setting_key IN (
         'security.ip_access.enabled',
         'security.ip_access.bypass_roles',
         'security.ip_access.trust_xff',
         'security.ip_access.allow_localhost_bypass'
       )`,
    );
    const out: Record<string, string> = {};
    for (const r of rows) {
      out[r.setting_key] = r.setting_value ?? '';
    }
    return out;
  }

  async getUserIpPolicy(userId: number): Promise<{ mode: string; allowedIps: string[] }> {
    const row = await this.findOne<IpAccessRow>(
      'SELECT mode, allowed_ips FROM user_ip_access WHERE user_id = ? LIMIT 1',
      [userId],
    );
    if (!row) return { mode: 'open', allowedIps: [] };
    const mode = (row.mode || 'open').toLowerCase();
    const raw = (row.allowed_ips || '').replace(/\r\n|\r/g, '\n');
    const allowedIps = raw
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return { mode, allowedIps };
  }
}
