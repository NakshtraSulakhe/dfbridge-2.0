import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

@Injectable()
export class SalesHierarchyService extends BaseRepository {
  isDirectorOrAdmin(role: string, permissions: string[] = []): boolean {
    const norm = normalizeRole(role);
    return (
      permissions.includes('*') ||
      norm === 'admin' ||
      norm === 'director' ||
      norm === 'manager_director' ||
      norm === 'sales_director'
    );
  }

  /**
   * Exact port of getSalesManagerForSdr() from includes/functions.php (lines 6510-6529).
   */
  async getSalesManagerForSdr(sdrUserId: number): Promise<number | null> {
    if (!sdrUserId || sdrUserId <= 0) return null;
    const row = await this.findOne<{ manager_user_id: number }>(
      `SELECT sm.manager_user_id
       FROM sales_manager_sdr_map sm
       JOIN users u ON u.id = sm.manager_user_id
       WHERE sm.sdr_user_id = ?
         AND u.role IN ('sales_manager', 'sales_director')
       ORDER BY sm.id DESC
       LIMIT 1`,
      [sdrUserId],
    );
    return row?.manager_user_id ? Number(row.manager_user_id) : null;
  }

  /**
   * Exact port of getCurrentSalesSdrIdsForManager() from includes/functions.php (lines 6585-6610).
   */
  async getCurrentSalesSdrIdsForManager(managerUserId: number): Promise<number[]> {
    if (!managerUserId || managerUserId <= 0) return [];
    const rows = await this.findMany<{ sdr_user_id: number }>(
      `SELECT sm.sdr_user_id
       FROM sales_manager_sdr_map sm
       JOIN (
         SELECT sdr_user_id, MAX(id) AS max_id
         FROM sales_manager_sdr_map
         GROUP BY sdr_user_id
       ) latest ON latest.max_id = sm.id
       WHERE sm.manager_user_id = ?
       ORDER BY sm.sdr_user_id`,
      [managerUserId],
    );
    return rows.map((r) => Number(r.sdr_user_id)).filter((id) => id > 0);
  }

  /**
   * Exact port of getSalesScopeUserIdsForCurrentUser() (includes/functions.php line 7252).
   * Returns null for Director/Admin (unrestricted), or array of allowed owner IDs.
   */
  async getScopeUserIds(user: AuthUser): Promise<number[] | null> {
    if (this.isDirectorOrAdmin(user.role, user.permissions)) {
      return null;
    }
    const norm = normalizeRole(user.role);
    if (norm === 'sales_manager') {
      const sdrIds = await this.getCurrentSalesSdrIdsForManager(user.id);
      return Array.from(new Set([user.id, ...sdrIds]));
    }
    if (norm === 'sdr') {
      return [user.id];
    }
    return [user.id];
  }

  /**
   * Exact port of resolveSalesManagerAssignment() from includes/functions.php (lines 6555-6583).
   */
  async resolveManagerAssignment(
    ownerId: number,
    requestedManagerId: number | null | undefined,
    actor: AuthUser,
  ): Promise<number | null> {
    const ownerRow = await this.findOne<{ role: string }>(
      'SELECT role FROM users WHERE id = ? LIMIT 1',
      [ownerId],
    );
    const ownerRole = normalizeRole(ownerRow?.role || '');
    const actorRole = normalizeRole(actor.role);

    if (ownerRole === 'sdr') {
      return this.getSalesManagerForSdr(ownerId);
    }

    if (actorRole === 'sales_manager' && actor.id > 0 && !this.isDirectorOrAdmin(actor.role, actor.permissions)) {
      return actor.id;
    }

    const reqMgr = requestedManagerId && requestedManagerId > 0 ? Number(requestedManagerId) : null;
    if (reqMgr !== null) {
      if (reqMgr === ownerId && ownerRole === 'sdr') {
        throw new BadRequestException('An employee cannot be their own sales manager');
      }
      const mgrRow = await this.findOne<{ role: string }>(
        'SELECT role FROM users WHERE id = ? LIMIT 1',
        [reqMgr],
      );
      const mgrRole = normalizeRole(mgrRow?.role || '');
      if (!['sales_manager', 'sales_director'].includes(mgrRole)) {
        throw new BadRequestException('Invalid sales manager');
      }
    }

    if (ownerRole === 'sales_manager' && reqMgr === null) {
      return ownerId > 0 ? ownerId : null;
    }

    return reqMgr;
  }

  async getHierarchyOverview() {
    const [directors, managers, sdrs, mappings, salesTeams] = await Promise.all([
      this.findMany<Record<string, unknown>>(
        `SELECT id, employee_id AS employeeId, full_name AS fullName, email, role, job_title AS jobTitle, is_active AS isActive
         FROM users WHERE role = 'sales_director' AND is_active = 1 ORDER BY full_name ASC`,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT id, employee_id AS employeeId, full_name AS fullName, email, role, job_title AS jobTitle, reporting_manager_id AS reportingManagerId, is_active AS isActive
         FROM users WHERE role = 'sales_manager' AND is_active = 1 ORDER BY full_name ASC`,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT id, employee_id AS employeeId, full_name AS fullName, email, role, job_title AS jobTitle, reporting_manager_id AS reportingManagerId, is_active AS isActive
         FROM users WHERE role = 'sdr' AND is_active = 1 ORDER BY full_name ASC`,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT sm.manager_user_id AS managerUserId, sm.sdr_user_id AS sdrUserId, sm.created_at AS createdAt
         FROM sales_manager_sdr_map sm
         JOIN (
           SELECT sdr_user_id, MAX(id) AS max_id
           FROM sales_manager_sdr_map
           GROUP BY sdr_user_id
         ) latest ON latest.max_id = sm.id`,
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT t.id, t.team_name AS teamName, t.manager_user_id AS managerUserId,
                m.full_name AS managerName, COUNT(tm.user_id) AS memberCount
         FROM teams t
         LEFT JOIN users m ON m.id = t.manager_user_id
         LEFT JOIN team_members tm ON tm.team_id = t.id
         WHERE t.team_name LIKE '%Sales%' OR m.role IN ('sales_director', 'sales_manager')
         GROUP BY t.id, t.team_name, t.manager_user_id, m.full_name
         ORDER BY t.team_name ASC`,
      ),
    ]);

    return { directors, managers, sdrs, mappings, salesTeams };
  }

  /**
   * Exact transactional port of modules/sales/manager-map.php POST handler.
   */
  async updateManagerSdrMap(managerUserId: number, sdrUserIds: number[], actor: AuthUser) {
    if (!this.isDirectorOrAdmin(actor.role, actor.permissions)) {
      throw new ForbiddenException('Only Sales Director or Admin can update Manager-SDR mappings');
    }
    if (!managerUserId || managerUserId <= 0) {
      throw new BadRequestException('Select a valid Sales Manager');
    }

    const mgr = await this.findOne<{ id: number; role: string }>(
      'SELECT id, role FROM users WHERE id = ? LIMIT 1',
      [managerUserId],
    );
    const mgrRole = normalizeRole(mgr?.role || '');
    if (!mgr || !['sales_manager', 'sales_director'].includes(mgrRole)) {
      throw new BadRequestException('Selected manager must have a sales_manager or sales_director role');
    }

    const cleanSdrs = Array.from(new Set(sdrUserIds.map(Number).filter((id) => id > 0)));
    if (cleanSdrs.includes(managerUserId)) {
      throw new BadRequestException('Circular reporting prevented: manager cannot be mapped as their own SDR');
    }

    return withTransaction(async (conn) => {
      await this.execute(
        'DELETE FROM sales_manager_sdr_map WHERE manager_user_id = ?',
        [managerUserId],
        conn,
      );

      if (cleanSdrs.length > 0) {
        const placeholders = cleanSdrs.map(() => '?').join(',');
        await this.execute(
          `DELETE FROM sales_manager_sdr_map WHERE sdr_user_id IN (${placeholders}) AND manager_user_id <> ?`,
          [...cleanSdrs, managerUserId],
          conn,
        );

        for (const sdrId of cleanSdrs) {
          await this.execute(
            'INSERT INTO sales_manager_sdr_map (manager_user_id, sdr_user_id, created_at) VALUES (?, ?, NOW())',
            [managerUserId, sdrId],
            conn,
          );
        }
      }

      return { managerUserId, sdrUserIds: cleanSdrs };
    });
  }
}
