import { Injectable } from '@nestjs/common';
import { BaseRepository, type PoolConnection } from '@dfbridge/database';
import type { EmployeeListQuery } from './employees.dto';
import type { EmployeeListItem, EmployeeProfile } from './employees.types';

const SORT_COLUMN_MAP: Record<EmployeeListQuery['sortBy'], string> = {
  fullName: 'u.full_name',
  employeeId: 'u.employee_id',
  department: 'u.department',
  designation: 'u.job_title',
  dateOfJoining: 'u.date_of_joining',
  createdAt: 'u.created_at',
};

@Injectable()
export class EmployeesRepository extends BaseRepository {
  async listEmployees(q: EmployeeListQuery): Promise<{ items: EmployeeListItem[]; total: number }> {
    const where: string[] = ['(u.client_id IS NULL OR u.client_id = 0)', '(u.vendor_id IS NULL OR u.vendor_id = 0)'];
    const params: unknown[] = [];

    if (q.status === 'active') where.push('u.is_active = 1');
    else if (q.status === 'inactive') where.push('u.is_active = 0');

    if (q.search) {
      const like = `%${q.search}%`;
      where.push('(u.full_name LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR u.employee_id LIKE ?)');
      params.push(like, like, like, like);
    }
    if (q.department) {
      where.push('u.department = ?');
      params.push(q.department);
    }
    if (q.designation) {
      where.push('u.job_title = ?');
      params.push(q.designation);
    }
    if (q.teamId) {
      where.push('tm.team_id = ?');
      params.push(q.teamId);
    }
    if (q.managerId) {
      where.push('u.reporting_manager_id = ?');
      params.push(q.managerId);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const sortCol = SORT_COLUMN_MAP[q.sortBy] || 'u.full_name';
    const sortDir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const offset = (q.page - 1) * q.perPage;

    const countRows = await this.findMany<{ total: number }>(
      `SELECT COUNT(DISTINCT u.id) AS total
       FROM users u
       LEFT JOIN team_members tm ON tm.user_id = u.id
       ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT u.id, u.employee_id, u.username, u.full_name, u.email, u.phone_number,
              u.profile_pic, u.role, u.department, u.job_title,
              ext.job_function_id, jf.name AS job_function_name,
              MIN(t.id) AS team_id, MIN(t.team_name) AS team_name,
              u.reporting_manager_id, m.full_name AS reporting_manager_name,
              DATE_FORMAT(u.date_of_joining, '%Y-%m-%d') AS date_of_joining,
              COALESCE(ext.employment_type, 'Full-Time') AS employment_type,
              u.is_active
       FROM users u
       LEFT JOIN users m ON m.id = u.reporting_manager_id
       LEFT JOIN team_members tm ON tm.user_id = u.id
       LEFT JOIN teams t ON t.id = tm.team_id
       LEFT JOIN hr_employee_extensions ext ON ext.user_id = u.id
       LEFT JOIN hr_job_functions jf ON jf.id = ext.job_function_id
       ${whereSql}
       GROUP BY u.id
       ORDER BY ${sortCol} ${sortDir}, u.id ASC
       LIMIT ? OFFSET ?`,
      [...params, q.perPage, offset],
    );

    const items: EmployeeListItem[] = rows.map((r) => ({
      id: Number(r.id),
      employeeId: r.employee_id ? String(r.employee_id) : null,
      username: String(r.username),
      fullName: String(r.full_name || r.username),
      email: String(r.email || ''),
      phoneNumber: r.phone_number ? String(r.phone_number) : null,
      profilePic: r.profile_pic ? String(r.profile_pic) : null,
      role: String(r.role),
      department: r.department ? String(r.department) : null,
      designation: r.job_title ? String(r.job_title) : null,
      jobFunctionId: r.job_function_id ? Number(r.job_function_id) : null,
      jobFunctionName: r.job_function_name ? String(r.job_function_name) : null,
      teamId: r.team_id ? Number(r.team_id) : null,
      teamName: r.team_name ? String(r.team_name) : null,
      reportingManagerId: r.reporting_manager_id ? Number(r.reporting_manager_id) : null,
      reportingManagerName: r.reporting_manager_name ? String(r.reporting_manager_name) : null,
      dateOfJoining: r.date_of_joining ? String(r.date_of_joining) : null,
      employmentType: String(r.employment_type || 'Full-Time'),
      isActive: Number(r.is_active) === 1,
    }));

    return { items, total };
  }

  async findEmployeeById(id: number, conn?: PoolConnection): Promise<EmployeeProfile | null> {
    const r = await this.findOne<Record<string, unknown>>(
      `SELECT u.id, u.employee_id, u.username, u.full_name, u.email, u.phone_number,
              u.profile_pic, u.role, u.department, u.job_title,
              u.reporting_manager_id, m.full_name AS reporting_manager_name,
              DATE_FORMAT(u.date_of_joining, '%Y-%m-%d') AS date_of_joining,
              COALESCE(DATE_FORMAT(pd.date_of_birth, '%Y-%m-%d'), DATE_FORMAT(u.date_of_birth, '%Y-%m-%d')) AS dob,
              pd.personal_email, pd.emergency_contact_number,
              u.address, u.emergency_contact, u.onboarding_notes, u.is_active,
              DATE_FORMAT(u.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
              ext.employment_type, ext.work_location, ext.gender, ext.alternate_contact,
              ext.job_function_id, jf.name AS job_function_name,
              MIN(t.id) AS team_id, MIN(t.team_name) AS team_name
       FROM users u
       LEFT JOIN users m ON m.id = u.reporting_manager_id
       LEFT JOIN user_personal_details pd ON pd.user_id = u.id
       LEFT JOIN hr_employee_extensions ext ON ext.user_id = u.id
       LEFT JOIN hr_job_functions jf ON jf.id = ext.job_function_id
       LEFT JOIN team_members tm ON tm.user_id = u.id
       LEFT JOIN teams t ON t.id = tm.team_id
       WHERE u.id = ?
       GROUP BY u.id
       LIMIT 1`,
      [id],
      conn,
    );
    if (!r) return null;

    const docs = await this.findMany<Record<string, unknown>>(
      `SELECT id, category, doc_type, original_name, DATE_FORMAT(uploaded_at, '%Y-%m-%d %H:%i:%s') AS uploaded_at
       FROM user_documents WHERE user_id = ? ORDER BY uploaded_at DESC`,
      [id],
      conn,
    );

    const audits = await this.findMany<Record<string, unknown>>(
      `SELECT a.id, a.actor_user_id, actor.full_name AS actor_name, a.action,
              a.previous_values, a.new_values, DATE_FORMAT(a.created_at, '%Y-%m-%d %H:%i:%s') AS created_at
       FROM hr_employee_audit_logs a
       LEFT JOIN users actor ON actor.id = a.actor_user_id
       WHERE a.target_user_id = ?
       ORDER BY a.id DESC LIMIT 50`,
      [id],
      conn,
    );

    return {
      id: Number(r.id),
      employeeId: r.employee_id ? String(r.employee_id) : null,
      username: String(r.username),
      fullName: String(r.full_name || r.username),
      email: String(r.email || ''),
      phoneNumber: r.phone_number ? String(r.phone_number) : null,
      profilePic: r.profile_pic ? String(r.profile_pic) : null,
      role: String(r.role),
      department: r.department ? String(r.department) : null,
      designation: r.job_title ? String(r.job_title) : null,
      jobFunctionId: r.job_function_id ? Number(r.job_function_id) : null,
      jobFunctionName: r.job_function_name ? String(r.job_function_name) : null,
      teamId: r.team_id ? Number(r.team_id) : null,
      teamName: r.team_name ? String(r.team_name) : null,
      reportingManagerId: r.reporting_manager_id ? Number(r.reporting_manager_id) : null,
      reportingManagerName: r.reporting_manager_name ? String(r.reporting_manager_name) : null,
      dateOfJoining: r.date_of_joining ? String(r.date_of_joining) : null,
      employmentType: String(r.employment_type || 'Full-Time'),
      isActive: Number(r.is_active) === 1,
      personalEmail: r.personal_email ? String(r.personal_email) : null,
      alternateContact: r.alternate_contact ? String(r.alternate_contact) : null,
      dateOfBirth: r.dob ? String(r.dob) : null,
      gender: r.gender ? String(r.gender) : null,
      workLocation: r.work_location ? String(r.work_location) : null,
      address: r.address ? String(r.address) : null,
      emergencyContact: r.emergency_contact_number
        ? String(r.emergency_contact_number)
        : r.emergency_contact
          ? String(r.emergency_contact)
          : null,
      onboardingNotes: r.onboarding_notes ? String(r.onboarding_notes) : null,
      createdAt: String(r.created_at || ''),
      documents: docs.map((d) => ({
        id: Number(d.id),
        category: String(d.category),
        docType: String(d.doc_type),
        originalName: String(d.original_name),
        uploadedAt: String(d.uploaded_at),
      })),
      auditHistory: audits.map((a) => ({
        id: Number(a.id),
        actorUserId: Number(a.actor_user_id),
        actorName: a.actor_name ? String(a.actor_name) : null,
        action: String(a.action),
        previousValues:
          typeof a.previous_values === 'string'
            ? (JSON.parse(a.previous_values) as Record<string, unknown>)
            : (a.previous_values as Record<string, unknown> | null),
        newValues:
          typeof a.new_values === 'string'
            ? (JSON.parse(a.new_values) as Record<string, unknown>)
            : (a.new_values as Record<string, unknown> | null),
        createdAt: String(a.created_at),
      })),
    };
  }

  async existsByUsernameOrEmailOrEmployeeId(
    username: string | null,
    email: string | null,
    employeeId: string | null,
    excludeId?: number,
    conn?: PoolConnection,
  ): Promise<{ field: string } | null> {
    if (username) {
      const r = await this.findOne<{ id: number }>(
        'SELECT id FROM users WHERE username = ? AND id <> ? LIMIT 1',
        [username, excludeId ?? 0],
        conn,
      );
      if (r) return { field: 'username' };
    }
    if (email) {
      const r = await this.findOne<{ id: number }>(
        'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
        [email, excludeId ?? 0],
        conn,
      );
      if (r) return { field: 'email' };
    }
    if (employeeId) {
      const r = await this.findOne<{ id: number }>(
        'SELECT id FROM users WHERE employee_id = ? AND id <> ? LIMIT 1',
        [employeeId, excludeId ?? 0],
        conn,
      );
      if (r) return { field: 'employeeId' };
    }
    return null;
  }

  async getReportingManagerId(userId: number, conn?: PoolConnection): Promise<number | null> {
    const r = await this.findOne<{ reporting_manager_id: number | null }>(
      'SELECT reporting_manager_id FROM users WHERE id = ? LIMIT 1',
      [userId],
      conn,
    );
    return r?.reporting_manager_id ? Number(r.reporting_manager_id) : null;
  }

  async recordAuditLog(
    actorUserId: number,
    targetUserId: number,
    action: string,
    previousValues: Record<string, unknown> | null,
    newValues: Record<string, unknown> | null,
    conn?: PoolConnection,
  ): Promise<void> {
    await this.execute(
      `INSERT INTO hr_employee_audit_logs (actor_user_id, target_user_id, action, previous_values, new_values)
       VALUES (?, ?, ?, ?, ?)`,
      [
        actorUserId,
        targetUserId,
        action,
        previousValues ? JSON.stringify(previousValues) : null,
        newValues ? JSON.stringify(newValues) : null,
      ],
      conn,
    );
  }
}
