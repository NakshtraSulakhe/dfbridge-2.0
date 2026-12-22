import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import {
  createEmployeeSchema,
  employeeListQuerySchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
} from './employees.dto';
import { EmployeesService } from './employees.service';

@ApiTags('HRMS - Employees')
@Controller('hrms/employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @RequirePermission('hr.access', 'users.internal.manage')
  @Get()
  @ApiOperation({ summary: 'List employees with server-side search, filters, sorting, and pagination' })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = employeeListQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.errors.map((e) => e.message).join('; '),
        errorCode: 'VALIDATION_ERROR',
      });
    }
    const { items, total } = await this.employeesService.list(parsed.data);
    return {
      items,
      meta: {
        page: parsed.data.page,
        perPage: parsed.data.perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / parsed.data.perPage)),
      },
    };
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiOperation({ summary: 'Export filtered employee directory as CSV' })
  async exportCsv(@Query() rawQuery: Record<string, unknown>) {
    const parsed = employeeListQuerySchema.safeParse({ ...rawQuery, page: 1, perPage: 100 });
    const q = parsed.success ? parsed.data : employeeListQuerySchema.parse({});
    const { items } = await this.employeesService.list(q);
    const header = [
      'Employee ID',
      'Full Name',
      'Username',
      'Email',
      'Phone',
      'Department',
      'Designation',
      'Team',
      'Reporting Manager',
      'Joining Date',
      'Role',
      'Status',
    ].join(',');
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((e) =>
      [
        e.employeeId,
        e.fullName,
        e.username,
        e.email,
        e.phoneNumber,
        e.department,
        e.designation,
        e.teamName,
        e.reportingManagerName,
        e.dateOfJoining,
        e.role,
        e.isActive ? 'Active' : 'Inactive',
      ]
        .map(esc)
        .join(','),
    );
    return [header, ...rows].join('\n');
  }

  @RequirePermission('hr.access', 'users.internal.manage', 'users.profile')
  @Get(':id')
  @ApiOperation({ summary: 'Get detailed employee profile including documents and audit history' })
  async getOne(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.employeesService.getById(id, req.user!);
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Post()
  @ApiOperation({ summary: 'Create a new employee and initialize organization & audit records' })
  async create(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.errors.map((e) => e.message).join('; '),
        errorCode: 'VALIDATION_ERROR',
      });
    }
    return this.employeesService.create(parsed.data, req.user!);
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch(':id')
  @ApiOperation({ summary: 'Update employee details, organization mapping, and audit history' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.errors.map((e) => e.message).join('; '),
        errorCode: 'VALIDATION_ERROR',
      });
    }
    return this.employeesService.update(id, parsed.data, req.user!);
  }

  @RequirePermission('users.internal.manage', 'admin.settings')
  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate an employee' })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateEmployeeStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.errors.map((e) => e.message).join('; '),
        errorCode: 'VALIDATION_ERROR',
      });
    }
    return this.employeesService.updateStatus(id, parsed.data.isActive, parsed.data.reason, req.user!);
  }
}
