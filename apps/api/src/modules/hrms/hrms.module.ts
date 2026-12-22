import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance/attendance.controller';
import { AttendanceRepository } from './attendance/attendance.repository';
import { AttendanceService } from './attendance/attendance.service';
import { BiometricController } from './biometric/biometric.controller';
import { BiometricService } from './biometric/biometric.service';
import { EmployeesController } from './employees/employees.controller';
import { EmployeesRepository } from './employees/employees.repository';
import { EmployeesService } from './employees/employees.service';
import { LeavesController } from './leaves/leaves.controller';
import { LeavesService } from './leaves/leaves.service';
import { LoansController } from './loans/loans.controller';
import { LoansService } from './loans/loans.service';
import { OrganizationController } from './organization/organization.controller';
import { OrganizationRepository } from './organization/organization.repository';
import { OrganizationService } from './organization/organization.service';
import { PayrollController } from './payroll/payroll.controller';
import { PayrollService } from './payroll/payroll.service';
import { SalaryController } from './salary/salary.controller';
import { SalaryService } from './salary/salary.service';
import { ShiftsController } from './shifts/shifts.controller';
import { ShiftsService } from './shifts/shifts.service';

@Module({
  controllers: [
    EmployeesController,
    OrganizationController,
    AttendanceController,
    ShiftsController,
    BiometricController,
    LeavesController,
    SalaryController,
    LoansController,
    PayrollController,
  ],
  providers: [
    EmployeesRepository,
    EmployeesService,
    OrganizationRepository,
    OrganizationService,
    AttendanceRepository,
    AttendanceService,
    ShiftsService,
    BiometricService,
    LeavesService,
    SalaryService,
    LoansService,
    PayrollService,
  ],
  exports: [
    EmployeesService,
    OrganizationService,
    AttendanceService,
    ShiftsService,
    BiometricService,
    LeavesService,
    SalaryService,
    LoansService,
    PayrollService,
  ],
})
export class HrmsModule {}
