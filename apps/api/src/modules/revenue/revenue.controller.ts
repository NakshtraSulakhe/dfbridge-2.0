import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { RevenueService } from './revenue.service';

@ApiTags('Revenue & Billing')
@Controller('revenue')
export class RevenueController {
  constructor(private readonly revenueService: RevenueService) {}

  @RequirePermission('revenue.access', 'sales.access', 'dashboard.operations')
  @Get('dashboard')
  @ApiOperation({
    summary:
      'Get legacy-compatible revenue dashboard (CPL allocated/generated/pending USD, accepted revenue, payroll, ROI, trends)',
  })
  getDashboard(
    @Query('range_preset') rangePreset: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('month') month: string | undefined,
    @Query('currency') currency: string | undefined,
    @Query('client_id') clientIdRaw: string | undefined,
    @Query('q') q: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('limit') limitRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.revenueService.getDashboard(req.user!, {
      rangePreset,
      dateFrom,
      dateTo,
      month,
      currency,
      clientId: clientIdRaw ? Number(clientIdRaw) : undefined,
      q,
      page: pageRaw ? Number(pageRaw) : undefined,
      limit: limitRaw ? Number(limitRaw) : undefined,
      sortBy,
      sortDir,
    });
  }

  @RequirePermission('revenue.access', 'sales.access', 'dashboard.operations')
  @Get('agent-roi')
  @ApiOperation({ summary: 'Get read-only Agent ROI breakdown (revenue vs HR payslip cost)' })
  getAgentRoi(
    @Query('month') month: string | undefined,
    @Query('agent_id') agentIdRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.revenueService.getAgentRoi(req.user!, {
      month,
      agentId: agentIdRaw ? Number(agentIdRaw) : undefined,
    });
  }

  @RequirePermission('revenue.access', 'vendors.access', 'dashboard.operations')
  @Get('vendors')
  @ApiOperation({ summary: 'Get read-only Vendor Revenue breakdown (billable Accepted leads)' })
  getVendorRevenue(
    @Query('vendor_id') vendorIdRaw: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.revenueService.getVendorRevenue(req.user!, {
      vendorId: vendorIdRaw ? Number(vendorIdRaw) : undefined,
      dateFrom,
      dateTo,
    });
  }
}
