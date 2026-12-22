import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import { SalesHierarchyService } from './sales-hierarchy.service';

const updateMapSchema = z.object({
  managerUserId: z.coerce.number().int().positive(),
  sdrUserIds: z.array(z.coerce.number().int().positive()).default([]),
});

@ApiTags('Sales - Hierarchy & Teams')
@Controller('sales/hierarchy')
export class SalesHierarchyController {
  constructor(private readonly hierarchyService: SalesHierarchyService) {}

  @RequirePermission('sales.access', 'sales.map.page', 'sales.dashboard.page')
  @Get()
  @ApiOperation({ summary: 'Get sales directors, managers, SDRs, mappings, and sales teams' })
  getOverview() {
    return this.hierarchyService.getHierarchyOverview();
  }

  @RequirePermission('sales.access', 'sales.map.page')
  @Put('manager-map')
  @ApiOperation({ summary: 'Update Manager <-> SDR mapping (Director/Admin only)' })
  updateManagerMap(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = updateMapSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.hierarchyService.updateManagerSdrMap(
      parsed.data.managerUserId,
      parsed.data.sdrUserIds,
      req.user!,
    );
  }
}
