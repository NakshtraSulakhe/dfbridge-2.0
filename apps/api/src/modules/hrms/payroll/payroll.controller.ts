import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import { PayrollService } from './payroll.service';

const calculateSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});

@ApiTags('HRMS - Payroll & Payslips')
@Controller('hrms/payroll')
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @RequirePermission('hr.payroll', 'hr.payroll.page')
  @Get('periods')
  @ApiOperation({ summary: 'List payroll periods and runs' })
  listPeriods() {
    return this.payrollService.listPeriods();
  }

  @RequirePermission('hr.payroll', 'hr.payroll.page')
  @Post('calculate')
  @ApiOperation({ summary: 'Calculate monthly payroll for all active employees' })
  calculate(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = calculateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.payrollService.calculateRun(parsed.data.year, parsed.data.month, req.user!);
  }

  @RequirePermission('hr.payroll', 'hr.payroll.page')
  @Get(':id')
  @ApiOperation({ summary: 'Get payroll run summary and per-employee breakdown' })
  getRun(@Param('id', ParseIntPipe) id: number) {
    return this.payrollService.getRunDetails(id);
  }

  @RequirePermission('hr.payroll', 'hr.payroll.page')
  @Get(':id/preview')
  @ApiOperation({ summary: 'Preview payroll run before approval' })
  previewRun(@Param('id', ParseIntPipe) id: number) {
    return this.payrollService.getRunDetails(id);
  }

  @RequirePermission('hr.payroll', 'hr.payroll.page')
  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit calculated payroll for review' })
  submitRun(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.payrollService.submitRun(id, req.user!);
  }

  @RequirePermission('hr.payroll', 'admin.settings')
  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve payroll run' })
  approveRun(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.payrollService.approveRun(id, req.user!);
  }

  @RequirePermission('hr.payroll', 'admin.settings')
  @Post(':id/finalize')
  @ApiOperation({ summary: 'Finalize payroll, generate payslips, deduct loan EMIs, and lock month' })
  finalizeRun(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.payrollService.finalizeRun(id, req.user!);
  }

  @RequirePermission('hr.payslips', 'hr.payroll', 'hr.access')
  @Get('employees/:id/payslips')
  @ApiOperation({ summary: 'List employee payslips (self or authorized HR/Payroll)' })
  getEmployeePayslips(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.payrollService.getEmployeePayslips(id, req.user!);
  }

  @RequirePermission('hr.payslips', 'hr.payroll', 'hr.access')
  @Get('employees/:id/payslips/:year/:month/pdf')
  @Header('Content-Type', 'application/pdf')
  @ApiOperation({ summary: 'Download employee payslip PDF' })
  async downloadPayslipPdf(
    @Param('id', ParseIntPipe) id: number,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const buf = await this.payrollService.generatePayslipPdfBuffer(id, year, month, req.user!);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="payslip-${id}-${year}-${String(month).padStart(2, '0')}.pdf"`,
    );
    res.send(buf);
  }
}
