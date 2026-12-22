import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { withTransaction } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { EmployeesRepository } from '../employees/employees.repository';
import { EmployeesService } from '../employees/employees.service';
import { OrganizationRepository } from './organization.repository';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly orgRepo: OrganizationRepository,
    private readonly empRepo: EmployeesRepository,
    private readonly empService: EmployeesService,
  ) {}

  getDepartments() {
    return this.orgRepo.listDepartments();
  }

  async createDepartment(name: string, headUserId: number | null, isActive: boolean, actor: AuthUser) {
    try {
      const res = await this.orgRepo['execute'](
        'INSERT INTO hr_departments (name, head_user_id, is_active, created_by) VALUES (?, ?, ?, ?)',
        [name, headUserId, isActive ? 1 : 0, actor.id],
      );
      return { id: Number(res.insertId), name, headUserId, isActive };
    } catch {
      throw new ConflictException({ message: 'Department already exists', errorCode: 'DUPLICATE_DEPARTMENT' });
    }
  }

  async updateDepartment(id: number, name: string, headUserId: number | null, isActive: boolean) {
    const res = await this.orgRepo['execute'](
      'UPDATE hr_departments SET name = ?, head_user_id = ?, is_active = ? WHERE id = ?',
      [name, headUserId, isActive ? 1 : 0, id],
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException({ message: 'Department not found', errorCode: 'NOT_FOUND' });
    }
    return { id, name, headUserId, isActive };
  }

  getDesignations() {
    return this.orgRepo.listDesignations();
  }

  async createDesignation(name: string, departmentId: number | null, isActive: boolean, actor: AuthUser) {
    try {
      const res = await this.orgRepo['execute'](
        'INSERT INTO hr_designations (name, department_id, is_active, created_by) VALUES (?, ?, ?, ?)',
        [name, departmentId, isActive ? 1 : 0, actor.id],
      );
      return { id: Number(res.insertId), name, departmentId, isActive };
    } catch {
      throw new ConflictException({ message: 'Designation already exists', errorCode: 'DUPLICATE_DESIGNATION' });
    }
  }

  async updateDesignation(id: number, name: string, departmentId: number | null, isActive: boolean) {
    const res = await this.orgRepo['execute'](
      'UPDATE hr_designations SET name = ?, department_id = ?, is_active = ? WHERE id = ?',
      [name, departmentId, isActive ? 1 : 0, id],
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException({ message: 'Designation not found', errorCode: 'NOT_FOUND' });
    }
    return { id, name, departmentId, isActive };
  }

  getJobFunctions() {
    return this.orgRepo.listJobFunctions();
  }

  getTeams() {
    return this.orgRepo.listTeams();
  }

  async createTeam(
    teamName: string,
    managerUserId: number,
    departmentId: number | null,
    isActive: boolean,
    actor: AuthUser,
  ) {
    return withTransaction(async (conn) => {
      try {
        const res = await this.orgRepo['execute'](
          'INSERT INTO teams (team_name, manager_user_id, created_by) VALUES (?, ?, ?)',
          [teamName, managerUserId, actor.id],
          conn,
        );
        const teamId = Number(res.insertId);
        await this.orgRepo['execute'](
          `INSERT INTO hr_team_metadata (team_id, department_id, is_active, updated_by)
           VALUES (?, ?, ?, ?)`,
          [teamId, departmentId, isActive ? 1 : 0, actor.id],
          conn,
        );
        return { id: teamId, teamName, managerUserId, departmentId, isActive };
      } catch {
        throw new ConflictException({ message: 'Team name already exists', errorCode: 'DUPLICATE_TEAM' });
      }
    });
  }

  async updateTeam(
    id: number,
    teamName: string,
    managerUserId: number,
    departmentId: number | null,
    isActive: boolean,
    actor: AuthUser,
  ) {
    return withTransaction(async (conn) => {
      const res = await this.orgRepo['execute'](
        'UPDATE teams SET team_name = ?, manager_user_id = ?, updated_at = NOW() WHERE id = ?',
        [teamName, managerUserId, id],
        conn,
      );
      if (res.affectedRows === 0) {
        throw new NotFoundException({ message: 'Team not found', errorCode: 'NOT_FOUND' });
      }
      await this.orgRepo['execute'](
        `INSERT INTO hr_team_metadata (team_id, department_id, is_active, updated_by)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           department_id = VALUES(department_id),
           is_active = VALUES(is_active),
           updated_by = VALUES(updated_by)`,
        [id, departmentId, isActive ? 1 : 0, actor.id],
        conn,
      );
      return { id, teamName, managerUserId, departmentId, isActive };
    });
  }

  async addTeamMember(teamId: number, userId: number, memberRole: string, actor: AuthUser) {
    await this.orgRepo['execute'](
      `INSERT INTO team_members (team_id, user_id, member_role, added_by)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE member_role = VALUES(member_role), added_by = VALUES(added_by)`,
      [teamId, userId, memberRole, actor.id],
    );
    return { teamId, userId, memberRole };
  }

  async removeTeamMember(teamId: number, userId: number) {
    await this.orgRepo['execute'](
      'DELETE FROM team_members WHERE team_id = ? AND user_id = ?',
      [teamId, userId],
    );
    return { removed: true };
  }

  async getReporting(userId: number) {
    const ctx = await this.orgRepo.getReportingContext(userId);
    if (!ctx.user) {
      throw new NotFoundException({ message: 'Employee not found', errorCode: 'EMPLOYEE_NOT_FOUND' });
    }
    return ctx;
  }

  async updateReporting(userId: number, reportingManagerId: number | null, actor: AuthUser) {
    const prevManagerId = await this.empRepo.getReportingManagerId(userId);
    await this.empService.validateReportingHierarchy(userId, reportingManagerId);

    await withTransaction(async (conn) => {
      await this.orgRepo['execute'](
        'UPDATE users SET reporting_manager_id = ?, updated_at = NOW() WHERE id = ?',
        [reportingManagerId, userId],
        conn,
      );
      await this.empRepo.recordAuditLog(
        actor.id,
        userId,
        'employee.reporting_changed',
        { reportingManagerId: prevManagerId },
        { reportingManagerId },
        conn,
      );
    });

    return this.getReporting(userId);
  }

  async getOrganizationTree() {
    const [departments, teams, employees] = await Promise.all([
      this.orgRepo.listDepartments(),
      this.orgRepo.listTeams(),
      this.orgRepo.getOrgTreeNodes(),
    ]);
    return { departments, teams, employees };
  }
}
