import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { checkDatabaseHealth, closePool, getPool } from '@dfbridge/database';
import type { AuthUser } from '@dfbridge/shared-types';
import { computeMonthlyTdsEstimate, computeSalaryStructure } from './salary/salary.calculator';
import { computePayrollForUserMonth } from './payroll/payroll.calculator';
import { SalaryService } from './salary/salary.service';
import { PayrollService } from './payroll/payroll.service';

describe('Milestone 2C — Salary, Loans, Payroll & Payslips', () => {
  after(async () => {
    await closePool();
  });

  it('matches legacy PHP computeSalaryStructure for Standard, High Take-Home, Compliance Heavy, and low-salary fallback', () => {
    const std = computeSalaryStructure(50000, 'Standard (Balanced)');
    assert.equal(std.structureType, 'Standard');
    assert.equal(std.basic, 22000);
    assert.equal(std.hra, 11000);
    assert.equal(std.conveyance, 1600);
    assert.equal(std.medical, 1250);
    assert.equal(std.specialAllowance, 14150);
    assert.equal(std.pf, 2640);
    assert.equal(std.professionalTax, 200);

    const high = computeSalaryStructure(50000, 'High Take-Home');
    assert.equal(high.structureType, 'High Take-Home');
    assert.equal(high.basic, 18000);
    assert.equal(high.hra, 7200);
    assert.equal(high.specialAllowance, 21950);
    assert.equal(high.pf, 2160);

    const comp = computeSalaryStructure(50000, 'Compliance Heavy');
    assert.equal(comp.structureType, 'Compliance Heavy');
    assert.equal(comp.basic, 25000);
    assert.equal(comp.hra, 12500);
    assert.equal(comp.specialAllowance, 9650);
    assert.equal(comp.pf, 3000);

    // Low salary fallback: special < 0 zeroes conveyance & medical and caps hra
    const low = computeSalaryStructure(5000, 'Standard');
    assert.equal(low.basic, 2200);
    assert.equal(low.hra, 1100);
    assert.equal(low.conveyance, 0);
    assert.equal(low.medical, 0);
    assert.equal(low.specialAllowance, 0);
  });

  it('matches legacy PHP computeMonthlyTdsEstimate slabs and 4% cess', () => {
    const tds = computeMonthlyTdsEstimate(100000, 5280, 200);
    // annual = 1,200,000; stdDed = 50,000; pf*12 = 63,360; pt*12 = 2,400 -> taxable = 1,084,240
    // 300k*0.05 (15,000) + 300k*0.10 (30,000) + 184,240*0.15 (27,636) = 72,636 * 1.04 / 12 = 6295.12
    assert.equal(tds, 6295.12);

    const zeroTds = computeMonthlyTdsEstimate(25000, 1320, 200);
    assert.equal(zeroTds, 0);
  });

  it('matches legacy PHP computePayrollForUserMonth for standard proration, new joiner proration, and 2x NCNS penalty', () => {
    const structure = computeSalaryStructure(44000, 'Standard');

    // Standard month: 20 present + 1 paidLeave + 0 half = 21 / 22 days; 1 NCNS day
    const stdPayroll = computePayrollForUserMonth({
      year: 2026,
      month: 11,
      joinDate: '2025-01-10',
      fullMonthWorkingDays: 22,
      workingDays: 22,
      presentDays: 20,
      halfDays: 0,
      absentDays: 1,
      ncnsDays: 1,
      paidLeaveDays: 1,
      unpaidLeaveDays: 0,
      salaryStructure: {
        structureType: structure.structureType,
        locked: false,
        basic: structure.basic,
        hra: structure.hra,
        conveyance: structure.conveyance,
        medical: structure.medical,
        specialAllowance: structure.specialAllowance,
        otherAllowance: structure.otherAllowance,
        totalSalary: structure.totalSalary,
        pf: structure.pf,
        professionalTax: structure.professionalTax,
        tds: structure.tds,
      },
      incentives: 2500,
      bonus: 1000,
      loanEmi: 1500,
    });

    assert.equal(stdPayroll.attendance.salary_proration_rule, 'standard_paid_days');
    assert.equal(stdPayroll.attendance.salary_working_days, 22);
    assert.equal(stdPayroll.attendance.salary_payable_days, 21);
    assert.equal(stdPayroll.attendance.attendance_factor, 0.9545);
    assert.equal(stdPayroll.earnings.salary_prorated, 42000);
    assert.equal(stdPayroll.earnings.gross, 45500);
    // NCNS 2x daily salary: 1 * 2 * (44000 / 22) = 4000
    assert.equal(stdPayroll.deductions.ncns_penalty_days, 2);
    assert.equal(stdPayroll.deductions.ncns_penalty_amount, 4000);
    assert.equal(
      stdPayroll.deductions.pf,
      Math.round((structure.pf * (21 / 22) + Number.EPSILON) * 100) / 100,
    );
    assert.equal(stdPayroll.deductions.professional_tax, 200);

    // New joiner month: joinDate in 2026-12 ignores paidLeaveDays and uses fullMonthWorkingDays
    const joinerPayroll = computePayrollForUserMonth({
      year: 2026,
      month: 12,
      joinDate: '2026-12-10',
      fullMonthWorkingDays: 23,
      workingDays: 15,
      presentDays: 14,
      halfDays: 1,
      absentDays: 0,
      ncnsDays: 0,
      paidLeaveDays: 2,
      unpaidLeaveDays: 0,
      salaryStructure: {
        structureType: structure.structureType,
        locked: false,
        basic: structure.basic,
        hra: structure.hra,
        conveyance: structure.conveyance,
        medical: structure.medical,
        specialAllowance: structure.specialAllowance,
        otherAllowance: structure.otherAllowance,
        totalSalary: structure.totalSalary,
        pf: structure.pf,
        professionalTax: structure.professionalTax,
        tds: structure.tds,
      },
      incentives: 0,
      bonus: 0,
      loanEmi: 0,
    });

    assert.equal(joinerPayroll.attendance.salary_proration_rule, 'new_joiner_present_days');
    assert.equal(joinerPayroll.attendance.salary_working_days, 23);
    assert.equal(joinerPayroll.attendance.salary_payable_days, 14.5);
  });

  it('enforces RBAC on employee payslip access (non-HR user cannot read another employee payslip)', async () => {
    const payrollService = new PayrollService();
    const regularUser: AuthUser = {
      id: 999999,
      username: 'agent999',
      email: 'agent@example.com',
      fullName: 'Regular Agent',
      role: 'agent',
      rawRole: 'agent',
      permissions: ['leads.view'],
      employeeId: 'EMP999',
      department: 'Operations',
      jobTitle: 'Agent',
      designation: 'Agent',
      profilePic: null,
      clientId: null,
      vendorId: null,
    };

    await assert.rejects(
      () => payrollService.getEmployeePayslips(1, regularUser),
      (err: unknown) => err instanceof ForbiddenException,
    );
    await assert.rejects(
      () => payrollService.generatePayslipPdfBuffer(1, 2026, 1, regularUser),
      (err: unknown) => err instanceof ForbiddenException,
    );
  });

  it('reads existing legacy salary structures and payslips from MySQL without modifying legacy data', async () => {
    const health = await checkDatabaseHealth();
    assert.equal(health.ok, true);

    const salaryService = new SalaryService();
    const employees = await salaryService.listEmployeesWithSalary();
    assert.ok(Array.isArray(employees));
    assert.ok(employees.length > 0);

    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT user_id, year, month FROM hr_payslips ORDER BY id DESC LIMIT 1',
    );
    const existingPayslips = rows as Array<{ user_id: number; year: number; month: number }>;
    if (existingPayslips.length > 0) {
      const sample = existingPayslips[0];
      const adminActor: AuthUser = {
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        fullName: 'Admin',
        role: 'admin',
        rawRole: 'admin',
        permissions: ['*'],
        employeeId: 'EMP001',
        department: 'Management',
        jobTitle: 'Admin',
        designation: 'Admin',
        profilePic: null,
        clientId: null,
        vendorId: null,
      };
      const payrollService = new PayrollService();
      const slips = await payrollService.getEmployeePayslips(Number(sample.user_id), adminActor);
      assert.ok(slips.length >= 1);

      const pdf = await payrollService.generatePayslipPdfBuffer(
        Number(sample.user_id),
        Number(sample.year),
        Number(sample.month),
        adminActor,
      );
      assert.ok(pdf.subarray(0, 8).toString('utf8').startsWith('%PDF-1.4'));
    }
  });
});
