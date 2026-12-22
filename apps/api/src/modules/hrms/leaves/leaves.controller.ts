import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import { LeavesService } from './leaves.service';

const applyLeaveSchema = z.object({
  leaveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leaveType: z.enum(['Paid Leave', 'Unpaid Leave']),
  reason: z.string().trim().min(2).max(1000),
});

const reviewLeaveSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

const holidaySchema = z.object({
  countryCode: z.string().trim().length(2).default('US'),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().trim().min(1).max(120),
});

@ApiTags('HRMS - Leaves & Holidays')
@Controller('hrms')
export class LeavesController {
  constructor(private readonly leavesService: LeavesService) {}

  @RequirePermission('hr.leaves', 'hr.access')
  @Get('leaves')
  @ApiOperation({ summary: 'List leave requests' })
  listLeaves(@Req() req: AuthenticatedRequest, @Query('status') status?: string) {
    return this.leavesService.listLeaves(req.user!, status);
  }

  @RequirePermission('hr.leaves', 'hr.access')
  @Get('leaves/balance')
  @ApiOperation({ summary: 'Get paid leave eligibility and balance for current user' })
  getBalance(@Req() req: AuthenticatedRequest, @Query('asOf') asOf?: string) {
    return this.leavesService.getLeaveBalance(req.user!.id, asOf);
  }

  @RequirePermission('hr.leaves', 'hr.access')
  @Post('leaves')
  @ApiOperation({ summary: 'Apply for Paid or Unpaid Leave' })
  applyLeave(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = applyLeaveSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.leavesService.applyLeave(req.user!, parsed.data);
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Patch('leaves/:id/approve')
  @ApiOperation({ summary: 'Approve a pending leave request and sync to attendance' })
  approveLeave(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = reviewLeaveSchema.safeParse(body ?? {});
    return this.leavesService.reviewLeave(
      id,
      'Approved',
      parsed.success ? parsed.data.notes : undefined,
      req.user!,
    );
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Patch('leaves/:id/reject')
  @ApiOperation({ summary: 'Reject a pending leave request' })
  rejectLeave(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = reviewLeaveSchema.safeParse(body ?? {});
    return this.leavesService.reviewLeave(
      id,
      'Rejected',
      parsed.success ? parsed.data.notes : undefined,
      req.user!,
    );
  }

  @RequirePermission('hr.leaves', 'hr.access')
  @Get('leave-policies')
  @ApiOperation({ summary: 'Get active leave policy configuration' })
  getPolicy() {
    return this.leavesService.getActivePolicy();
  }

  @RequirePermission('admin.settings', 'hr.attendance_admin')
  @Patch('leave-policies/:id')
  @ApiOperation({ summary: 'Update configurable leave policy (replaces hardcoded 2026-06-01 cutoff)' })
  updatePolicy(@Param('id', ParseIntPipe) id: number, @Body() body: Record<string, unknown>) {
    return this.leavesService.updatePolicy(id, body);
  }

  @RequirePermission('hr.leaves', 'hr.access')
  @Get('holidays')
  @ApiOperation({ summary: 'List holidays' })
  listHolidays(@Query('year') year?: string) {
    return this.leavesService.listHolidays(year ? Number(year) : undefined);
  }

  @RequirePermission('admin.settings', 'hr.attendance_admin')
  @Post('holidays')
  @ApiOperation({ summary: 'Add a holiday' })
  addHoliday(@Body() body: unknown) {
    const parsed = holidaySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.leavesService.addHoliday(
      parsed.data.countryCode,
      parsed.data.holidayDate,
      parsed.data.name,
    );
  }
}
