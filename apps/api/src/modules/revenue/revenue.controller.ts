import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { RevenueService } from './revenue.service';

@ApiTags('Revenue & Billing')
@Controller('revenue')
export class RevenueController {
  constructor(private readonly revenueService: RevenueService) {}

  @RequirePermission('leads.manage')
  @Get('dashboard')
  @ApiOperation({ summary: 'Get legacy-compatible CPL revenue dashboard (allocated, generated, pending USD)' })
  getDashboard(
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('client_id') clientIdRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.revenueService.getDashboard(req.user!, {
      dateFrom,
      dateTo,
      clientId: clientIdRaw ? Number(clientIdRaw) : undefined,
    });
  }
}
