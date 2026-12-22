import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { getPool } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { ProductivityService } from './productivity.service';

const TARGET_ADMIN_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
]);

@Injectable()
export class ProductivityTargetsService {
  constructor(private readonly productivityService: ProductivityService) {}

  private assertTargetAdmin(user: AuthUser) {
    const role = normalizeRole(user.role);
    if (!TARGET_ADMIN_ROLES.has(role)) {
      throw new ForbiddenException('Only authorized managers/admins can configure productivity targets');
    }
  }

  async listTargets(user: AuthUser, filters: { agentId?: number; year?: number; month?: number }): Promise<any[]> {
    const role = normalizeRole(user.role);
    const isAdmin = TARGET_ADMIN_ROLES.has(role);

    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (!isAdmin) {
      where.push('pt.agent_id = ?');
      params.push(user.id);
    } else if (filters.agentId && filters.agentId > 0) {
      where.push('pt.agent_id = ?');
      params.push(filters.agentId);
    }

    if (filters.year && filters.year > 2000) {
      where.push('pt.year = ?');
      params.push(filters.year);
    }
    if (filters.month && filters.month >= 1 && filters.month <= 12) {
      where.push('pt.month = ?');
      params.push(filters.month);
    }

    const [rows] = await getPool().execute(
      `SELECT pt.*, u.full_name AS agent_name
       FROM productivity_targets pt
       LEFT JOIN users u ON u.id = pt.agent_id
       WHERE ${where.join(' AND ')}
       ORDER BY pt.year DESC, pt.month DESC, pt.id DESC
       LIMIT 200`,
      params,
    );
    return rows as any[];
  }

  async getTargetById(user: AuthUser, id: number): Promise<any> {
    const [rows] = await getPool().execute(
      `SELECT * FROM productivity_targets WHERE id = ? LIMIT 1`,
      [id],
    );
    const row = (rows as any[])[0];
    if (!row) {
      throw new NotFoundException('Productivity target not found');
    }
    this.productivityService.assertEmployeeScope(user, Number(row.agent_id));
    return row;
  }

  async createTarget(
    user: AuthUser,
    input: {
      agent_id: number;
      year: number;
      month: number;
      working_days: number;
      daily_target: number;
      monthly_target: number;
      minimum_target?: number | null;
    },
  ): Promise<any> {
    this.assertTargetAdmin(user);
    if (input.month < 1 || input.month > 12) {
      throw new BadRequestException('month must be between 1 and 12');
    }

    const [res]: any = await getPool().execute(
      `INSERT INTO productivity_targets
         (agent_id, year, month, working_days, daily_target, monthly_target, minimum_target, assigned_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.agent_id,
        input.year,
        input.month,
        input.working_days,
        input.daily_target,
        input.monthly_target,
        input.minimum_target ?? null,
        user.id,
      ],
    );
    return this.getTargetById(user, Number(res.insertId));
  }

  async updateTarget(
    user: AuthUser,
    id: number,
    input: {
      working_days?: number;
      daily_target?: number;
      monthly_target?: number;
      minimum_target?: number | null;
    },
  ): Promise<any> {
    this.assertTargetAdmin(user);
    await this.getTargetById(user, id);

    const updates: string[] = ['updated_by = ?', 'updated_at = NOW()'];
    const params: any[] = [user.id];

    if (input.working_days !== undefined) {
      updates.push('working_days = ?');
      params.push(input.working_days);
    }
    if (input.daily_target !== undefined) {
      updates.push('daily_target = ?');
      params.push(input.daily_target);
    }
    if (input.monthly_target !== undefined) {
      updates.push('monthly_target = ?');
      params.push(input.monthly_target);
    }
    if (input.minimum_target !== undefined) {
      updates.push('minimum_target = ?');
      params.push(input.minimum_target);
    }

    params.push(id);
    await getPool().execute(
      `UPDATE productivity_targets SET ${updates.join(', ')} WHERE id = ? LIMIT 1`,
      params,
    );
    return this.getTargetById(user, id);
  }

  async getDailyAchievement(user: AuthUser, employeeId: number, date: string): Promise<any> {
    const pts = await this.productivityService.computeAgentPeriodPoints(user, employeeId, date, date);
    const [yearStr, monthStr] = date.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    const [rows] = await getPool().execute(
      `SELECT daily_target FROM productivity_targets WHERE agent_id = ? AND year = ? AND month = ? ORDER BY id DESC LIMIT 1`,
      [employeeId, year, month],
    );
    const targetPoints = Number((rows as any[])[0]?.daily_target ?? 0);
    const achievedPoints = Number(pts.points ?? 0);
    const achievementPct = targetPoints > 0 ? Number(((achievedPoints / targetPoints) * 100).toFixed(2)) : 0;
    const remainingPoints = Number(Math.max(0, targetPoints - achievedPoints).toFixed(4));

    return {
      employeeId,
      date,
      targetPoints,
      achievedPoints,
      achievementPct,
      remainingPoints,
      qualified: pts.qualified,
    };
  }

  async getMonthlyAchievement(user: AuthUser, employeeId: number, year: number, month: number): Promise<any> {
    const mm = String(month).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dateFrom = `${year}-${mm}-01`;
    const dateTo = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;

    const pts = await this.productivityService.computeAgentPeriodPoints(user, employeeId, dateFrom, dateTo);
    const [rows] = await getPool().execute(
      `SELECT monthly_target, working_days FROM productivity_targets WHERE agent_id = ? AND year = ? AND month = ? ORDER BY id DESC LIMIT 1`,
      [employeeId, year, month],
    );
    const targetPoints = Number((rows as any[])[0]?.monthly_target ?? 0);
    const achievedPoints = Number(pts.points ?? 0);
    const achievementPct = targetPoints > 0 ? Number(((achievedPoints / targetPoints) * 100).toFixed(2)) : 0;
    const remainingPoints = Number(Math.max(0, targetPoints - achievedPoints).toFixed(4));

    return {
      employeeId,
      year,
      month,
      targetPoints,
      achievedPoints,
      achievementPct,
      remainingPoints,
      qualified: pts.qualified,
    };
  }
}
