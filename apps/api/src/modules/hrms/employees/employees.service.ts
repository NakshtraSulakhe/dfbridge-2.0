import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { withTransaction, type PoolConnection } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import type {
  CreateEmployeeInput,
  EmployeeListQuery,
  UpdateEmployeeInput,
} from './employees.dto';
import { EmployeesRepository } from './employees.repository';

const ADMIN_ASSIGNABLE_ROLES = new Set(['admin', 'director', 'manager_director']);

@Injectable()
export class EmployeesService {
  constructor(private readonly repo: EmployeesRepository) {}

  private assertCanAssignRole(actor: AuthUser, targetRole: string): void {
    const normActor = normalizeRole(actor.role);
    const normTarget = normalizeRole(targetRole);
    if (ADMIN_ASSIGNABLE_ROLES.has(normTarget) && normActor !== 'admin') {
      throw new ForbiddenException({
        message: 'Only system administrators can assign administrative roles',
        errorCode: 'ADMIN_ROLE_ASSIGNMENT_FORBIDDEN',
      });
    }
  }

  async validateReportingHierarchy(
    employeeId: number | null,
    managerId: number | null | undefined,
    conn?: PoolConnection,
  ): Promise<void> {
    if (!managerId || managerId <= 0) return;
    if (employeeId && employeeId === managerId) {
      throw new BadRequestException({
        message: 'An employee cannot be their own reporting manager',
        errorCode: 'CIRCULAR_REPORTING',
      });
    }

    const visited = new Set<number>();
    if (employeeId) visited.add(employeeId);

    let current: number | null = managerId;
    let depth = 0;
    while (current && depth < 50) {
      if (visited.has(current)) {
        throw new BadRequestException({
          message: 'Circular reporting relationship detected in manager hierarchy',
          errorCode: 'CIRCULAR_REPORTING',
        });
      }
      visited.add(current);
      current = await this.repo.getReportingManagerId(current, conn);
      depth++;
    }
  }

  async list(query: EmployeeListQuery) {
    return this.repo.listEmployees(query);
  }

  async getById(id: number, actor: AuthUser) {
    const profile = await this.repo.findEmployeeById(id);
    if (!profile) {
      throw new NotFoundException({ message: 'Employee not found', errorCode: 'EMPLOYEE_NOT_FOUND' });
    }
    const isPrivileged =
      normalizeRole(actor.role) === 'admin' ||
      actor.permissions.includes('*') ||
      actor.permissions.includes('users.internal.manage') ||
      actor.permissions.includes('hr.access');
    if (!isPrivileged && actor.id !== id) {
      throw new ForbiddenException({
        message: 'You are not authorized to view this employee profile',
        errorCode: 'FORBIDDEN',
      });
    }
    return profile;
  }

  async create(input: CreateEmployeeInput, actor: AuthUser) {
    this.assertCanAssignRole(actor, input.role);

    const dup = await this.repo.existsByUsernameOrEmailOrEmployeeId(
      input.username,
      input.email,
      input.employeeId || null,
    );
    if (dup) {
      throw new ConflictException({
        message: `An employee with this ${dup.field} already exists`,
        errorCode: 'DUPLICATE_EMPLOYEE',
      });
    }

    await this.validateReportingHierarchy(null, input.reportingManagerId);

    const fullName = `${input.firstName} ${input.lastName}`.trim();
    const rawPassword = input.password || 'Welcome@123';
    const hashed = await bcrypt.hash(rawPassword, 10);
    const canonicalRole = normalizeRole(input.role);

    const createdId = await withTransaction(async (conn) => {
      const res = await this.repo['execute'](
        `INSERT INTO users
          (username, password, full_name, email, role, is_active, employee_id, date_of_joining,
           job_title, phone_number, department, reporting_manager_id, address, emergency_contact,
           onboarding_notes, date_of_birth, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          input.username,
          hashed,
          fullName,
          input.email,
          canonicalRole,
          input.isActive ? 1 : 0,
          input.employeeId || null,
          input.dateOfJoining || null,
          input.designation,
          input.phoneNumber || null,
          input.department,
          input.reportingManagerId || null,
          input.address || null,
          input.emergencyContact || null,
          input.onboardingNotes || null,
          input.dateOfBirth || null,
        ],
        conn,
      );

      const newId = Number(res.insertId);
      let finalEmpId = input.employeeId?.trim() || '';
      if (!finalEmpId) {
        finalEmpId = `EMP${String(newId).padStart(5, '0')}`;
        await this.repo['execute'](
          'UPDATE users SET employee_id = ? WHERE id = ?',
          [finalEmpId, newId],
          conn,
        );
      }

      if (input.personalEmail || input.emergencyContact || input.dateOfBirth) {
        await this.repo['execute'](
          `INSERT INTO user_personal_details (user_id, personal_email, emergency_contact_number, date_of_birth, created_at)
           VALUES (?, ?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE
             personal_email = VALUES(personal_email),
             emergency_contact_number = VALUES(emergency_contact_number),
             date_of_birth = VALUES(date_of_birth),
             updated_at = NOW()`,
          [
            newId,
            input.personalEmail || null,
            input.emergencyContact || null,
            input.dateOfBirth || null,
          ],
          conn,
        );
      }

      await this.repo['execute'](
        `INSERT INTO hr_employee_extensions
          (user_id, employment_type, work_location, gender, alternate_contact, job_function_id, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           employment_type = VALUES(employment_type),
           work_location = VALUES(work_location),
           gender = VALUES(gender),
           alternate_contact = VALUES(alternate_contact),
           job_function_id = VALUES(job_function_id),
           updated_by = VALUES(updated_by)`,
        [
          newId,
          input.employmentType || 'Full-Time',
          input.workLocation || null,
          input.gender || null,
          input.alternateContact || null,
          input.jobFunctionId || null,
          actor.id,
        ],
        conn,
      );

      if (input.teamId) {
        await this.repo['execute'](
          `INSERT INTO team_members (team_id, user_id, member_role, added_by)
           VALUES (?, ?, 'member', ?)
           ON DUPLICATE KEY UPDATE added_by = VALUES(added_by)`,
          [input.teamId, newId, actor.id],
          conn,
        );
      }

      await this.repo.recordAuditLog(
        actor.id,
        newId,
        'employee.created',
        null,
        {
          employeeId: finalEmpId,
          username: input.username,
          fullName,
          email: input.email,
          role: canonicalRole,
          department: input.department,
          designation: input.designation,
          reportingManagerId: input.reportingManagerId || null,
        },
        conn,
      );

      return newId;
    });

    return this.repo.findEmployeeById(createdId);
  }

  async update(id: number, input: UpdateEmployeeInput, actor: AuthUser) {
    const existing = await this.repo.findEmployeeById(id);
    if (!existing) {
      throw new NotFoundException({ message: 'Employee not found', errorCode: 'EMPLOYEE_NOT_FOUND' });
    }

    if (input.role) {
      this.assertCanAssignRole(actor, input.role);
    }

    if (input.email || input.employeeId) {
      const dup = await this.repo.existsByUsernameOrEmailOrEmployeeId(
        null,
        input.email || null,
        input.employeeId || null,
        id,
      );
      if (dup) {
        throw new ConflictException({
          message: `An employee with this ${dup.field} already exists`,
          errorCode: 'DUPLICATE_EMPLOYEE',
        });
      }
    }

    if (input.reportingManagerId !== undefined) {
      await this.validateReportingHierarchy(id, input.reportingManagerId);
    }

    const fullName =
      input.firstName || input.lastName
        ? `${input.firstName ?? ''} ${input.lastName ?? ''}`.trim()
        : existing.fullName;

    await withTransaction(async (conn) => {
      await this.repo['execute'](
        `UPDATE users
         SET full_name = ?,
             email = ?,
             role = ?,
             is_active = ?,
             employee_id = ?,
             date_of_joining = ?,
             job_title = ?,
             phone_number = ?,
             department = ?,
             reporting_manager_id = ?,
             address = ?,
             emergency_contact = ?,
             onboarding_notes = ?,
             date_of_birth = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [
          fullName,
          input.email ?? existing.email,
          input.role ? normalizeRole(input.role) : existing.role,
          input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.isActive ? 1 : 0,
          input.employeeId !== undefined ? input.employeeId || null : existing.employeeId,
          input.dateOfJoining !== undefined ? input.dateOfJoining || null : existing.dateOfJoining,
          input.designation ?? existing.designation,
          input.phoneNumber !== undefined ? input.phoneNumber || null : existing.phoneNumber,
          input.department ?? existing.department,
          input.reportingManagerId !== undefined
            ? input.reportingManagerId || null
            : existing.reportingManagerId,
          input.address !== undefined ? input.address || null : existing.address,
          input.emergencyContact !== undefined
            ? input.emergencyContact || null
            : existing.emergencyContact,
          input.onboardingNotes !== undefined
            ? input.onboardingNotes || null
            : existing.onboardingNotes,
          input.dateOfBirth !== undefined ? input.dateOfBirth || null : existing.dateOfBirth,
          id,
        ],
        conn,
      );

      await this.repo['execute'](
        `INSERT INTO hr_employee_extensions
          (user_id, employment_type, work_location, gender, alternate_contact, job_function_id, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           employment_type = VALUES(employment_type),
           work_location = VALUES(work_location),
           gender = VALUES(gender),
           alternate_contact = VALUES(alternate_contact),
           job_function_id = VALUES(job_function_id),
           updated_by = VALUES(updated_by)`,
        [
          id,
          input.employmentType ?? existing.employmentType,
          input.workLocation !== undefined ? input.workLocation || null : existing.workLocation,
          input.gender !== undefined ? input.gender || null : existing.gender,
          input.alternateContact !== undefined
            ? input.alternateContact || null
            : existing.alternateContact,
          input.jobFunctionId !== undefined ? input.jobFunctionId || null : existing.jobFunctionId,
          actor.id,
        ],
        conn,
      );

      if (input.teamId !== undefined) {
        await this.repo['execute']('DELETE FROM team_members WHERE user_id = ?', [id], conn);
        if (input.teamId) {
          await this.repo['execute'](
            `INSERT INTO team_members (team_id, user_id, member_role, added_by) VALUES (?, ?, 'member', ?)`,
            [input.teamId, id, actor.id],
            conn,
          );
        }
      }

      await this.repo.recordAuditLog(
        actor.id,
        id,
        'employee.updated',
        {
          department: existing.department,
          designation: existing.designation,
          role: existing.role,
          reportingManagerId: existing.reportingManagerId,
          isActive: existing.isActive,
        },
        {
          department: input.department ?? existing.department,
          designation: input.designation ?? existing.designation,
          role: input.role ? normalizeRole(input.role) : existing.role,
          reportingManagerId:
            input.reportingManagerId !== undefined
              ? input.reportingManagerId
              : existing.reportingManagerId,
          isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
        },
        conn,
      );
    });

    return this.repo.findEmployeeById(id);
  }

  async updateStatus(id: number, isActive: boolean, reason: string | undefined, actor: AuthUser) {
    const existing = await this.repo.findEmployeeById(id);
    if (!existing) {
      throw new NotFoundException({ message: 'Employee not found', errorCode: 'EMPLOYEE_NOT_FOUND' });
    }
    if (id === actor.id && !isActive) {
      throw new BadRequestException({
        message: 'You cannot deactivate your own account',
        errorCode: 'SELF_DEACTIVATION_FORBIDDEN',
      });
    }

    await withTransaction(async (conn) => {
      await this.repo['execute'](
        'UPDATE users SET is_active = ?, updated_at = NOW() WHERE id = ?',
        [isActive ? 1 : 0, id],
        conn,
      );
      await this.repo.recordAuditLog(
        actor.id,
        id,
        isActive ? 'employee.activated' : 'employee.deactivated',
        { isActive: existing.isActive },
        { isActive, reason: reason || null },
        conn,
      );
    });

    return { id, isActive };
  }
}
