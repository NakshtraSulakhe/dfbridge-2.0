import {
  BadRequestException,
  Body,
  Controller,
  Delete,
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
import { BiometricService } from './biometric.service';

const deviceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  model: z.string().trim().max(80).default('DS-K1T343EFWX'),
  serialNumber: z.string().trim().max(100).optional(),
  ipAddress: z.string().trim().min(3).max(64),
  port: z.coerce.number().int().min(1).max(65535).default(80),
  protocol: z.enum(['http', 'https']).default('http'),
  username: z.string().trim().min(1).max(80).default('admin'),
  password: z.string().min(1).max(128),
  location: z.string().trim().max(120).optional(),
  syncIntervalSec: z.coerce.number().int().min(15).max(3600).default(60),
  isActive: z.boolean().default(true),
});

const mappingSchema = z.object({
  deviceId: z.coerce.number().int().positive(),
  deviceUserId: z.string().trim().min(1).max(64),
  userId: z.coerce.number().int().positive(),
});

const ingestSchema = z.object({
  events: z.array(
    z.object({
      externalEventId: z.string().min(1),
      deviceUserId: z.string().min(1),
      eventTime: z.string().min(1),
      direction: z.enum(['IN', 'OUT', 'UNKNOWN']).default('UNKNOWN'),
      verifyMode: z.string().optional(),
      rawPayload: z.record(z.unknown()).optional(),
    }),
  ),
});

@ApiTags('HRMS - Biometric')
@Controller('hrms')
export class BiometricController {
  constructor(private readonly biometricService: BiometricService) {}

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Get('biometric-devices')
  @ApiOperation({ summary: 'List biometric devices (credentials masked/excluded)' })
  listDevices() {
    return this.biometricService.listDevices();
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Get('biometric-devices/dashboard')
  @ApiOperation({ summary: 'Biometric device connectivity & sync status dashboard' })
  getDashboard() {
    return this.biometricService.getDeviceStatusDashboard();
  }

  @RequirePermission('admin.settings', 'hr.attendance_admin')
  @Post('biometric-devices')
  @ApiOperation({ summary: 'Register a Hikvision biometric terminal' })
  createDevice(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = deviceSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.biometricService.createDevice(parsed.data, req.user!);
  }

  @RequirePermission('admin.settings', 'hr.attendance_admin')
  @Patch('biometric-devices/:id')
  @ApiOperation({ summary: 'Update a biometric device configuration' })
  updateDevice(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = deviceSchema.partial().safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.biometricService.updateDevice(id, parsed.data);
  }

  @RequirePermission('admin.settings', 'hr.attendance_admin')
  @Post('biometric-devices/:id/ingest')
  @ApiOperation({ summary: 'Ingest parsed biometric events from biometric-connector service' })
  ingestEvents(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    const parsed = ingestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.biometricService.ingestEvents(id, parsed.data.events);
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Get('biometric-mappings')
  @ApiOperation({ summary: 'List biometric device-user to employee mappings' })
  listMappings(@Query('deviceId') deviceId?: string) {
    return this.biometricService.listMappings(deviceId ? Number(deviceId) : undefined);
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Post('biometric-mappings')
  @ApiOperation({ summary: 'Map a biometric device user ID to an employee' })
  upsertMapping(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = mappingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.biometricService.upsertMapping(
      parsed.data.deviceId,
      parsed.data.deviceUserId,
      parsed.data.userId,
      req.user!,
    );
  }

  @RequirePermission('hr.attendance_admin', 'admin.settings')
  @Delete('biometric-mappings/:id')
  @ApiOperation({ summary: 'Remove a biometric device-user mapping' })
  deleteMapping(@Param('id', ParseIntPipe) id: number) {
    return this.biometricService.deleteMapping(id);
  }
}
