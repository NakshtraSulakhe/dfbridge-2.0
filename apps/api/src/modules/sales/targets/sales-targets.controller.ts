import { BadRequestException, Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../../guards/auth.guard';
import { RequirePermission } from '../../../guards/decorators';
import { SalesTargetsService } from './sales-targets.service';

const saveTargetsSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  entries: z.array(
    z.object({
      userId: z.coerce.number().int().positive(),
      targetNewAccounts: z.coerce.number().int().min(0),
      targetRevenueUsd: z.coerce.number().min(0),
      commissionPercent: z.coerce.number().min(0).max(100),
    }),
  ),
});

@ApiTags('Sales - Dashboard & Targets')
@Controller('sales')
export class SalesTargetsController {
  constructor(private readonly targetsService: SalesTargetsService) {}

  @RequirePermission('sales.access', 'sales.dashboard.page')
  @Get('dashboard')
  @ApiOperation({ summary: 'Get scoped sales pipeline dashboard summary' })
  getDashboard(@Req() req: AuthenticatedRequest) {
    return this.targetsService.getDashboardSummary(req.user!);
  }

  @RequirePermission('sales.access', 'sales.targets.page')
  @Get('targets')
  @ApiOperation({ summary: 'Get monthly sales targets, commission %, and actuals' })
  getTargets(
    @Req() req: AuthenticatedRequest,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) : now.getMonth() + 1;
    return this.targetsService.getTargetsForMonth(y, m, req.user!);
  }

  @RequirePermission('sales.access', 'sales.targets.page')
  @Get('revenue-progress')
  @ApiOperation({ summary: 'Get legacy getSalesRevenueProgress() campaign CPL allocation & delivery USD metrics' })
  getRevenueProgress(@Req() req: AuthenticatedRequest) {
    return this.targetsService.getSalesRevenueProgress(req.user!);
  }

  @RequirePermission('sales.access', 'sales.targets.page')
  @Post('targets')
  @ApiOperation({ summary: 'Save monthly targets and commission % (Director/Admin only)' })
  saveTargets(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = saveTargetsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.targetsService.saveTargetsForMonth(
      parsed.data.year,
      parsed.data.month,
      parsed.data.entries,
      req.user!,
    );
  }
}
