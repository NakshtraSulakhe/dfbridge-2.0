import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import { RequirePermission } from '../../../guards/decorators';
import { computeSalaryStructure } from './salary.calculator';
import { SalaryService } from './salary.service';

const salaryAssignSchema = z.object({
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalSalary: z.coerce.number().min(0),
  structureType: z.string().default('Standard'),
  basic: z.coerce.number().min(0).optional(),
  hra: z.coerce.number().min(0).optional(),
  conveyance: z.coerce.number().min(0).optional(),
  medical: z.coerce.number().min(0).optional(),
  specialAllowance: z.coerce.number().min(0).optional(),
  otherAllowance: z.coerce.number().min(0).optional(),
  pf: z.coerce.number().min(0).optional(),
  professionalTax: z.coerce.number().min(0).optional(),
  tds: z.coerce.number().min(0).optional(),
  locked: z.boolean().default(false),
});

@ApiTags('HRMS - Salary')
@Controller('hrms/salary')
export class SalaryController {
  constructor(private readonly salaryService: SalaryService) {}

  @RequirePermission('hr.payroll', 'hr.salary_setup.page')
  @Get('employees')
  @ApiOperation({ summary: 'List active employees with current effective salary structure' })
  listEmployees() {
    return this.salaryService.listEmployeesWithSalary();
  }

  @RequirePermission('hr.payroll', 'hr.salary_setup.page')
  @Post('preview')
  @ApiOperation({ summary: 'Preview legacy salary structure breakdown (Basic, HRA, PF, PT, TDS)' })
  preview(@Body() body: { totalSalary: number; structureType?: string }) {
    return computeSalaryStructure(Number(body.totalSalary || 0), body.structureType || 'Standard');
  }

  @RequirePermission('hr.payroll', 'hr.salary_setup.page')
  @Get('employees/:id')
  @ApiOperation({ summary: 'Get employee current salary profile' })
  getEmployeeSalary(@Param('id', ParseIntPipe) id: number) {
    return this.salaryService.getEmployeeSalary(id);
  }

  @RequirePermission('hr.payroll', 'hr.salary_setup.page')
  @Get('employees/:id/history')
  @ApiOperation({ summary: 'Get employee salary revision history' })
  getSalaryHistory(@Param('id', ParseIntPipe) id: number) {
    return this.salaryService.getSalaryHistory(id);
  }

  @RequirePermission('hr.payroll', 'admin.settings')
  @Post('employees/:id')
  @ApiOperation({ summary: 'Assign or revise employee salary structure (preserves history)' })
  assignSalary(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = salaryAssignSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.salaryService.assignOrReviseSalary(id, parsed.data);
  }
}
