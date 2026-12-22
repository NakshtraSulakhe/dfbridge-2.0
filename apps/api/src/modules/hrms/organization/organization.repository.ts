import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@dfbridge/database';

@Injectable()
export class OrganizationRepository extends BaseRepository {
  async listDepartments() {
    return this.findMany<Record<string, unknown>>(
      `SELECT d.id, d.name, d.head_user_id AS headUserId, h.full_name AS headName,
              d.is_active AS isActive,
              COUNT(DISTINCT u.id) AS employeeCount
       FROM hr_departments d
       LEFT JOIN users h ON h.id = d.head_user_id
       LEFT JOIN users u ON u.department = d.name AND u.is_active = 1
       GROUP BY d.id
       ORDER BY d.name ASC`,
    );
  }

  async listDesignations() {
    return this.findMany<Record<string, unknown>>(
      `SELECT g.id, g.name, g.department_id AS departmentId, d.name AS departmentName,
              g.is_active AS isActive,
              COUNT(DISTINCT u.id) AS employeeCount
       FROM hr_designations g
       LEFT JOIN hr_departments d ON d.id = g.department_id
       LEFT JOIN users u ON u.job_title = g.name AND u.is_active = 1
       GROUP BY g.id
       ORDER BY g.name ASC`,
    );
  }

  async listJobFunctions() {
    return this.findMany<Record<string, unknown>>(
      `SELECT jf.id, jf.name, jf.code, jf.description, jf.is_active AS isActive,
              COUNT(DISTINCT ext.user_id) AS employeeCount
       FROM hr_job_functions jf
       LEFT JOIN hr_employee_extensions ext ON ext.job_function_id = jf.id
       GROUP BY jf.id
       ORDER BY jf.name ASC`,
    );
  }

  async listTeams() {
    const teams = await this.findMany<Record<string, unknown>>(
      `SELECT t.id, t.team_name AS teamName, t.manager_user_id AS managerUserId,
              m.full_name AS managerName,
              tm_meta.department_id AS departmentId, d.name AS departmentName,
              COALESCE(tm_meta.is_active, 1) AS isActive,
              COUNT(DISTINCT tm.user_id) AS memberCount
       FROM teams t
       LEFT JOIN users m ON m.id = t.manager_user_id
       LEFT JOIN hr_team_metadata tm_meta ON tm_meta.team_id = t.id
       LEFT JOIN hr_departments d ON d.id = tm_meta.department_id
       LEFT JOIN team_members tm ON tm.team_id = t.id
       GROUP BY t.id
       ORDER BY t.team_name ASC`,
    );

    const members = await this.findMany<Record<string, unknown>>(
      `SELECT tm.team_id AS teamId, tm.user_id AS userId, tm.member_role AS memberRole,
              u.full_name AS fullName, u.employee_id AS employeeId, u.job_title AS designation, u.role
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       ORDER BY u.full_name ASC`,
    );

    const byTeam = new Map<number, Array<Record<string, unknown>>>();
    for (const mem of members) {
      const tid = Number(mem.teamId);
      if (!byTeam.has(tid)) byTeam.set(tid, []);
      byTeam.get(tid)!.push(mem);
    }

    return teams.map((t) => ({
      ...t,
      isActive: Number(t.isActive) === 1,
      members: byTeam.get(Number(t.id)) ?? [],
    }));
  }

  async getReportingContext(userId: number) {
    const user = await this.findOne<Record<string, unknown>>(
      `SELECT u.id, u.full_name AS fullName, u.employee_id AS employeeId, u.department, u.job_title AS designation,
              u.reporting_manager_id AS reportingManagerId, m.full_name AS reportingManagerName
       FROM users u
       LEFT JOIN users m ON m.id = u.reporting_manager_id
       WHERE u.id = ? LIMIT 1`,
      [userId],
    );
    const directReports = await this.findMany<Record<string, unknown>>(
      `SELECT id, full_name AS fullName, employee_id AS employeeId, department, job_title AS designation, role, is_active AS isActive
       FROM users WHERE reporting_manager_id = ? ORDER BY full_name ASC`,
      [userId],
    );
    return { user, directReports };
  }

  async getOrgTreeNodes() {
    return this.findMany<Record<string, unknown>>(
      `SELECT u.id, u.employee_id AS employeeId, u.full_name AS fullName, u.role,
              u.department, u.job_title AS designation, u.reporting_manager_id AS reportingManagerId,
              u.is_active AS isActive
       FROM users u
       WHERE (u.client_id IS NULL OR u.client_id = 0)
         AND (u.vendor_id IS NULL OR u.vendor_id = 0)
         AND u.is_active = 1
       ORDER BY u.full_name ASC`,
    );
  }
}
