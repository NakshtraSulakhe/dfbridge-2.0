import { Injectable, NotFoundException } from '@nestjs/common';
import { BaseRepository } from '@dfbridge/database';
import { computeSalaryStructure } from './salary.calculator';

@Injectable()
export class SalaryService extends BaseRepository {
  async listEmployeesWithSalary() {
    return this.findMany<Record<string, unknown>>(
      `SELECT u.id AS userId, u.employee_id AS employeeId, u.full_name AS fullName,
              u.department, u.job_title AS designation,
              s.id AS salaryId,
              DATE_FORMAT(s.effective_date, '%Y-%m-%d') AS effectiveDate,
              s.structure_type AS structureType,
              s.total_salary AS totalSalary,
              s.basic, s.hra, s.conveyance, s.medical,
              s.special_allowance AS specialAllowance,
              s.other_allowance AS otherAllowance,
              s.pf, s.professional_tax AS professionalTax, s.tds,
              s.locked
       FROM users u
       LEFT JOIN hr_salary_structures s ON s.id = (
         SELECT s2.id FROM hr_salary_structures s2
         WHERE s2.user_id = u.id
         ORDER BY s2.effective_date DESC, s2.id DESC
         LIMIT 1
       )
       WHERE u.is_active = 1
         AND (u.client_id IS NULL OR u.client_id = 0)
         AND (u.vendor_id IS NULL OR u.vendor_id = 0)
       ORDER BY u.full_name ASC`,
    );
  }

  async getEmployeeSalary(userId: number) {
    const user = await this.findOne<{ id: number; full_name: string; employee_id: string | null }>(
      'SELECT id, full_name, employee_id FROM users WHERE id = ? LIMIT 1',
      [userId],
    );
    if (!user) throw new NotFoundException({ message: 'Employee not found', errorCode: 'NOT_FOUND' });

    const current = await this.findOne<Record<string, unknown>>(
      `SELECT id, user_id AS userId, DATE_FORMAT(effective_date, '%Y-%m-%d') AS effectiveDate,
              structure_type AS structureType, total_salary AS totalSalary,
              basic, hra, conveyance, medical, special_allowance AS specialAllowance,
              other_allowance AS otherAllowance, pf, professional_tax AS professionalTax,
              tds, locked, created_at AS createdAt
       FROM hr_salary_structures
       WHERE user_id = ?
       ORDER BY effective_date DESC, id DESC LIMIT 1`,
      [userId],
    );
    return { user, current };
  }

  async getSalaryHistory(userId: number) {
    return this.findMany<Record<string, unknown>>(
      `SELECT id, DATE_FORMAT(effective_date, '%Y-%m-%d') AS effectiveDate,
              structure_type AS structureType, total_salary AS totalSalary,
              basic, hra, conveyance, medical, special_allowance AS specialAllowance,
              other_allowance AS otherAllowance, pf, professional_tax AS professionalTax,
              tds, locked, created_at AS createdAt
       FROM hr_salary_structures
       WHERE user_id = ?
       ORDER BY effective_date DESC, id DESC`,
      [userId],
    );
  }

  async assignOrReviseSalary(
    userId: number,
    input: {
      effectiveDate: string;
      totalSalary: number;
      structureType: string;
      basic?: number;
      hra?: number;
      conveyance?: number;
      medical?: number;
      specialAllowance?: number;
      otherAllowance?: number;
      pf?: number;
      professionalTax?: number;
      tds?: number;
      locked?: boolean;
    },
  ) {
    const computed = computeSalaryStructure(input.totalSalary, input.structureType);

    // Always insert a new effective-dated revision so historical salary records are preserved!
    const res = await this.execute(
      `INSERT INTO hr_salary_structures
        (user_id, effective_date, structure_type, total_salary, basic, hra, conveyance, medical,
         special_allowance, other_allowance, pf, professional_tax, tds, locked, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        userId,
        input.effectiveDate,
        computed.structureType,
        computed.totalSalary,
        input.basic ?? computed.basic,
        input.hra ?? computed.hra,
        input.conveyance ?? computed.conveyance,
        input.medical ?? computed.medical,
        input.specialAllowance ?? computed.specialAllowance,
        input.otherAllowance ?? computed.otherAllowance,
        input.pf ?? computed.pf,
        input.professionalTax ?? computed.professionalTax,
        input.tds ?? computed.tds,
        input.locked ? 1 : 0,
      ],
    );

    return { id: Number(res.insertId), userId, effectiveDate: input.effectiveDate, ...computed };
  }
}
