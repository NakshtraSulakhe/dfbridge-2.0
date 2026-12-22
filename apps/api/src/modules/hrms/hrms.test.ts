import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { EmployeesRepository } from './employees/employees.repository';
import { EmployeesService } from './employees/employees.service';
import { OrganizationRepository } from './organization/organization.repository';

const hrActor: AuthUser = {
  id: 1,
  username: 'hr_manager',
  email: 'hr@example.com',
  fullName: 'HR Manager',
  role: 'operations_manager',
  rawRole: 'operations_manager',
  employeeId: 'EMP00001',
  department: 'Human Resources',
  designation: 'HR',
  jobTitle: 'HR',
  clientId: null,
  vendorId: null,
  profilePic: null,
  permissions: ['users.internal.manage', 'hr.access'],
};

describe('HRMS Module (Employees & Organization)', () => {
  after(async () => {
    await closePool();
  });

  it('prevents self-reporting and multi-hop circular reporting hierarchies', async () => {
    const chain: Record<number, number | null> = { 10: 20, 20: 30, 30: null };
    const mockRepo = {
      getReportingManagerId: async (uid: number) => chain[uid] ?? null,
    } as unknown as EmployeesRepository;
    const svc = new EmployeesService(mockRepo);

    // Self-manager
    await assert.rejects(() => svc.validateReportingHierarchy(10, 10), BadRequestException);
    // 30 -> 10 when 10 -> 20 -> 30 creates a cycle
    await assert.rejects(() => svc.validateReportingHierarchy(30, 10), BadRequestException);
    // Valid manager assignment (40 -> 10)
    await svc.validateReportingHierarchy(40, 10);
  });

  it('forbids non-admin users from assigning administrative roles', async () => {
    const mockRepo = {
      existsByUsernameOrEmailOrEmployeeId: async () => null,
      getReportingManagerId: async () => null,
    } as unknown as EmployeesRepository;
    const svc = new EmployeesService(mockRepo);

    await assert.rejects(
      () =>
        svc.create(
          {
            username: 'new_admin',
            firstName: 'Test',
            lastName: 'Admin',
            email: 'newadmin@example.com',
            department: 'Management',
            designation: 'Director',
            role: 'admin',
            employmentType: 'Full-Time',
            isActive: true,
          },
          hrActor,
        ),
      ForbiddenException,
    );
  });

  it('rejects duplicate employee email or employeeId', async () => {
    const mockRepo = {
      existsByUsernameOrEmailOrEmployeeId: async () => ({ field: 'email' }),
    } as unknown as EmployeesRepository;
    const svc = new EmployeesService(mockRepo);

    await assert.rejects(
      () =>
        svc.create(
          {
            username: 'dup_user',
            firstName: 'Dup',
            lastName: 'User',
            email: 'existing@example.com',
            department: 'Operations',
            designation: 'Agent',
            role: 'operations_agent',
            employmentType: 'Full-Time',
            isActive: true,
          },
          hrActor,
        ),
      ConflictException,
    );
  });

  it('prevents self-deactivation', async () => {
    const mockRepo = {
      findEmployeeById: async (id: number) => ({ id, isActive: true }),
    } as unknown as EmployeesRepository;
    const svc = new EmployeesService(mockRepo);

    await assert.rejects(() => svc.updateStatus(1, false, 'test', hrActor), BadRequestException);
  });

  it('reads existing legacy employees and org structure from MySQL (read-only)', async () => {
    const health = await checkDatabaseHealth();
    if (!health.ok) return;

    const empRepo = new EmployeesRepository();
    const orgRepo = new OrganizationRepository();

    const { items, total } = await empRepo.listEmployees({
      page: 1,
      perPage: 5,
      status: 'active',
      sortBy: 'fullName',
      sortOrder: 'asc',
    });
    assert.ok(total > 0);
    assert.ok(items.length > 0);

    const [depts, desigs, jfs, teams] = await Promise.all([
      orgRepo.listDepartments(),
      orgRepo.listDesignations(),
      orgRepo.listJobFunctions(),
      orgRepo.listTeams(),
    ]);
    assert.ok(depts.length >= 10);
    assert.ok(desigs.length >= 20);
    assert.ok(jfs.length >= 8);
    assert.ok(teams.length >= 6);
  });
});
