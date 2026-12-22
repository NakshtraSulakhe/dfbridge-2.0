import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import { ShiftsService } from './shifts.service';

const shiftSchema = z.object({
  name: z.string().trim().min(1).max(80),
  shiftCode: z.string().trim().max(32).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  graceMinutes: z.coerce.number().int().min(0).max(120).default(10),
  breakDurationMinutes: z.coerce.number().int().min(0).max(240).default(60),
  lateThresholdMinutes: z.coerce.number().int().min(0).max(120).default(10),
  earlyDepartureThresholdMinutes: z.coerce.number().int().min(0).max(120).default(15),
  workingHoursMinutes: z.coerce.number().int().min(60).max(960).default(465),
  weeklyOffs: z.array(z.number().int().min(0).max(6)).default([0, 6]),
  active: z.boolean().default(true),
});

const assignShiftSchema = z.object({
  userId: z.coerce.number().int().positive(),
  shiftId: z.coerce.number().int().positive(),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const assignTeamShiftSchema = z.object({
  teamId: z.coerce.number().int().positive(),
  shiftId: z.coerce.number().int().positive(),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

@ApiTags('HRMS - Shifts')
@Controller('hrms')
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @RequirePermission('hr.shifts', 'hr.access')
  @Get('shifts')
  @ApiOperation({ summary: 'List all configured shifts' })
  listShifts() {
    return this.shiftsService.listShifts();
  }

  @RequirePermission('hr.shifts', 'admin.settings')
  @Post('shifts')
  @ApiOperation({ summary: 'Create a shift' })
  createShift(@Body() body: unknown) {
    const parsed = shiftSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.shiftsService.createShift(parsed.data);
  }

  @RequirePermission('hr.shifts', 'admin.settings')
  @Patch('shifts/:id')
  @ApiOperation({ summary: 'Update a shift' })
  updateShift(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = shiftSchema.partial().safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.shiftsService.updateShift(id, parsed.data);
  }

  @RequirePermission('hr.shifts', 'hr.access')
  @Get('shift-assignments')
  @ApiOperation({ summary: 'List employee shift assignments' })
  listAssignments() {
    return this.shiftsService.listAssignments();
  }

  @RequirePermission('hr.shifts', 'admin.settings')
  @Post('shift-assignments')
  @ApiOperation({ summary: 'Assign a shift to an employee with effective date' })
  assignEmployee(@Body() body: unknown) {
    const parsed = assignShiftSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.shiftsService.assignEmployeeShift(
      parsed.data.userId,
      parsed.data.shiftId,
      parsed.data.effectiveDate,
    );
  }

  @RequirePermission('hr.shifts', 'admin.settings')
  @Post('shift-assignments/team')
  @ApiOperation({ summary: 'Assign a shift to a team with effective date' })
  assignTeam(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = assignTeamShiftSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.shiftsService.assignTeamShift(
      parsed.data.teamId,
      parsed.data.shiftId,
      parsed.data.effectiveDate,
      req.user!.id,
    );
  }
}
