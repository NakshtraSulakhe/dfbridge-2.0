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
import { AttendanceService } from './attendance.service';

const correctionSchema = z.object({
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  correctionType: z.string().trim().min(2).max(48),
  requestedPunchIn: z.string().optional(),
  requestedPunchOut: z.string().optional(),
  reason: z.string().trim().min(3).max(1000),
});

const reviewCorrectionSchema = z.object({
  decision: z.enum(['Approved', 'Rejected']),
  reviewNotes: z.string().trim().max(1000).optional(),
});

@ApiTags('HRMS - Attendance')
@Controller('hrms/attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @RequirePermission('hr.attendance', 'hr.access')
  @Get('me')
  @ApiOperation({ summary: 'Get current employee attendance status, shift, and history' })
  getMyAttendance(@Req() req: AuthenticatedRequest) {
    return this.attendanceService.getMyAttendance(req.user!);
  }

  @RequirePermission('hr.attendance', 'hr.access')
  @Post('punch-in')
  @ApiOperation({ summary: 'Manual Punch In using server-side timestamp' })
  punchIn(@Req() req: AuthenticatedRequest) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const ua = String(req.headers['user-agent'] || '');
    return this.attendanceService.punchIn(req.user!, ip, ua);
  }

  @RequirePermission('hr.attendance', 'hr.access')
  @Post('punch-out')
  @ApiOperation({ summary: 'Manual Punch Out using server-side timestamp' })
  punchOut(@Req() req: AuthenticatedRequest) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const ua = String(req.headers['user-agent'] || '');
    return this.attendanceService.punchOut(req.user!, ip, ua);
  }

  @RequirePermission('hr.attendance_admin', 'hr.access')
  @Get('summary')
  @ApiOperation({ summary: 'HR/Admin attendance dashboard summary KPIs' })
  getSummary(@Query('date') date?: string) {
    return this.attendanceService.getSummary(date);
  }

  @RequirePermission('hr.attendance_admin', 'hr.access')
  @Get()
  @ApiOperation({ summary: 'List employee attendance directory for a date' })
  listDirectory(
    @Query('date') date?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.attendanceService.listDirectory({
      date,
      department,
      status,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 25,
    });
  }

  @RequirePermission('hr.attendance', 'hr.access')
  @Get('corrections')
  @ApiOperation({ summary: 'List attendance correction requests' })
  listCorrections(@Req() req: AuthenticatedRequest, @Query('status') status?: string) {
    return this.attendanceService.listCorrections(req.user!, status);
  }

  @RequirePermission('hr.attendance', 'hr.access')
  @Post('corrections')
  @ApiOperation({ summary: 'Submit an attendance correction request' })
  submitCorrection(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = correctionSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.attendanceService.submitCorrection(req.user!, parsed.data);
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Patch('corrections/:id')
  @ApiOperation({ summary: 'Approve or reject an attendance correction request' })
  reviewCorrection(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = reviewCorrectionSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.attendanceService.reviewCorrection(
      id,
      parsed.data.decision,
      parsed.data.reviewNotes,
      req.user!,
    );
  }

  @RequirePermission('hr.attendance', 'hr.attendance_admin', 'hr.access')
  @Get(':employeeId')
  @ApiOperation({ summary: 'Get attendance history for a specific employee' })
  getEmployeeAttendance(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.attendanceService.getEmployeeAttendance(employeeId, req.user!);
  }
}
