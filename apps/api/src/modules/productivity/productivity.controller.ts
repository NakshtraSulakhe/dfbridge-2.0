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
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import { DailyIncentiveService } from './daily-incentive.service';
import { IncentiveApprovalService } from './incentive-approval.service';
import { IncentiveDisbursementService } from './incentive-disbursement.service';
import { IncentiveHistoryService } from './incentive-history.service';
import { IncentiveReportsService } from './incentive-reports.service';
import { IncentiveSettlementService } from './incentive-settlement.service';
import { MonthlyIncentiveService } from './monthly-incentive.service';
import { ProductivityService } from './productivity.service';
import { ProductivityTargetsService } from './productivity-targets.service';

const createTargetZ = z.object({
  agent_id: z.coerce.number().int().positive(),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  working_days: z.coerce.number().int().min(1).max(31),
  daily_target: z.coerce.number().int().min(0),
  monthly_target: z.coerce.number().int().min(0),
  minimum_target: z.coerce.number().int().min(0).nullable().optional(),
});

const updateTargetZ = z.object({
  working_days: z.coerce.number().int().min(1).max(31).optional(),
  daily_target: z.coerce.number().int().min(0).optional(),
  monthly_target: z.coerce.number().int().min(0).optional(),
  minimum_target: z.coerce.number().int().min(0).nullable().optional(),
});

const approvePayoutsZ = z.object({
  payout_ids: z.array(z.coerce.number().int().positive()).min(1),
  action: z.enum(['approve', 'reject']),
  remarks: z.string().trim().max(1000).optional(),
});

const settleWorkDateZ = z.object({
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(['finalize', 'dry_run', 'recalculate_unpaid']).optional(),
  agent_ids: z.array(z.coerce.number().int().positive()).optional(),
});

const disbursePayoutsZ = z.object({
  payout_ids: z.array(z.coerce.number().int().positive()).min(1),
  payment_reference: z.string().trim().min(1).max(128),
  payment_method: z.enum(['bank_transfer', 'upi']).optional(),
});

const upsertBeneficiaryZ = z.object({
  agent_id: z.coerce.number().int().positive().optional(),
  payment_method: z.enum(['bank_transfer', 'upi']),
  account_holder_name: z.string().trim().max(150).optional(),
  bank_name: z.string().trim().max(120).optional(),
  account_number: z.string().trim().max(64).optional(),
  ifsc_code: z.string().trim().max(20).optional(),
  upi_id: z.string().trim().max(100).optional(),
});

@ApiTags('Productivity & Scoring')
@Controller('productivity')
export class ProductivityController {
  constructor(
    private readonly productivityService: ProductivityService,
    private readonly targetsService: ProductivityTargetsService,
    private readonly dailyIncentiveService: DailyIncentiveService,
    private readonly monthlyIncentiveService: MonthlyIncentiveService,
    private readonly historyService: IncentiveHistoryService,
    private readonly approvalService: IncentiveApprovalService,
    private readonly settlementService: IncentiveSettlementService,
    private readonly disbursementService: IncentiveDisbursementService,
    private readonly reportsService: IncentiveReportsService,
  ) {}

  @RequirePermission('leads.my.page')
  @Get('campaign-points')
  @ApiOperation({ summary: 'Get legacy campaign-type points, MQL factors, and extra lead bonus mappings' })
  getCampaignPoints() {
    return this.productivityService.getCampaignPointsConfig();
  }

  @RequirePermission('leads.my.page')
  @Get('agent/:employeeId/daily')
  @ApiOperation({ summary: 'Calculate daily productivity points for an employee' })
  getAgentDaily(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Query('date') date: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    return this.productivityService.computeAgentPeriodPoints(req.user!, employeeId, targetDate, targetDate);
  }

  @RequirePermission('leads.my.page')
  @Get('agent/:employeeId/monthly')
  @ApiOperation({ summary: 'Calculate monthly productivity points for an employee' })
  getAgentMonthly(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const from = dateFrom || `${yyyy}-${mm}-01`;
    const to = dateTo || now.toISOString().slice(0, 10);
    return this.productivityService.computeAgentPeriodPoints(req.user!, employeeId, from, to);
  }

  @RequirePermission('leads.manage')
  @Get('campaign/:campaignId')
  @ApiOperation({ summary: 'Calculate campaign-level productivity breakdown by agent' })
  getCampaignProductivity(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const from = dateFrom || `${yyyy}-${mm}-01`;
    const to = dateTo || now.toISOString().slice(0, 10);
    return this.productivityService.getCampaignProductivity(req.user!, campaignId, from, to);
  }

  @RequirePermission('leads.my.page')
  @Get('targets')
  @ApiOperation({ summary: 'List productivity targets (role-scoped)' })
  listTargets(
    @Query('agent_id') agentIdRaw: string | undefined,
    @Query('year') yearRaw: string | undefined,
    @Query('month') monthRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.targetsService.listTargets(req.user!, {
      agentId: agentIdRaw ? Number(agentIdRaw) : undefined,
      year: yearRaw ? Number(yearRaw) : undefined,
      month: monthRaw ? Number(monthRaw) : undefined,
    });
  }

  @RequirePermission('leads.my.page')
  @Get('targets/achievement/daily')
  @ApiOperation({ summary: 'Get daily target achievement for an employee' })
  getDailyAchievement(
    @Query('employee_id', ParseIntPipe) employeeId: number,
    @Query('date') date: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.targetsService.getDailyAchievement(
      req.user!,
      employeeId,
      date || new Date().toISOString().slice(0, 10),
    );
  }

  @RequirePermission('leads.my.page')
  @Get('targets/achievement/monthly')
  @ApiOperation({ summary: 'Get monthly target achievement for an employee' })
  getMonthlyAchievement(
    @Query('employee_id', ParseIntPipe) employeeId: number,
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.targetsService.getMonthlyAchievement(req.user!, employeeId, year, month);
  }

  @RequirePermission('leads.my.page')
  @Get('targets/:id')
  @ApiOperation({ summary: 'Get productivity target by ID' })
  getTargetById(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.targetsService.getTargetById(req.user!, id);
  }

  @RequirePermission('leads.manage')
  @Post('targets')
  @ApiOperation({ summary: 'Create a productivity target' })
  createTarget(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = createTargetZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.targetsService.createTarget(req.user!, parsed.data);
  }

  @RequirePermission('leads.manage')
  @Patch('targets/:id')
  @ApiOperation({ summary: 'Update a productivity target' })
  updateTarget(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateTargetZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.targetsService.updateTarget(req.user!, id, parsed.data);
  }

  @RequirePermission('leads.my.page')
  @Get('incentives/daily')
  @ApiOperation({ summary: 'Preview daily incentive calculation for an employee (read-only)' })
  getDailyIncentivePreview(
    @Query('employee_id', ParseIntPipe) employeeId: number,
    @Query('date') date: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.dailyIncentiveService.calculateAgentDaily(
      req.user!,
      employeeId,
      date || new Date().toISOString().slice(0, 10),
    );
  }

  @RequirePermission('leads.my.page')
  @Get('incentives/monthly')
  @ApiOperation({ summary: 'Preview monthly incentive calculation for an employee (read-only)' })
  getMonthlyIncentivePreview(
    @Query('employee_id', ParseIntPipe) employeeId: number,
    @Query('month') month: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    return this.monthlyIncentiveService.calculateAgentMonthly(req.user!, employeeId, targetMonth);
  }

  @RequirePermission('leads.my.page')
  @Get('incentives/history')
  @ApiOperation({ summary: 'Get historical daily incentive payouts and summary (role-scoped)' })
  getIncentiveHistory(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Query('agent_id') agentIdRaw: string | undefined,
    @Query('approval_status') approvalStatus: string | undefined,
    @Query('payment_status') paymentStatus: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('limit') limitRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.historyService.getHistory(req.user!, {
      from,
      to,
      agentId: agentIdRaw ? Number(agentIdRaw) : undefined,
      approvalStatus,
      paymentStatus,
      page: pageRaw ? Number(pageRaw) : 1,
      limit: limitRaw ? Number(limitRaw) : 50,
    });
  }

  @RequirePermission('leads.my.page')
  @Get('incentives/history/:id')
  @ApiOperation({ summary: 'Get incentive payout status and audit events by ID' })
  getIncentiveStatusDetail(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.historyService.getPayoutStatusDetail(req.user!, id);
  }

  @RequirePermission('leads.manage')
  @Post('incentives/approve')
  @ApiOperation({ summary: 'Approve or reject pending daily incentive payouts' })
  approveIncentives(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = approvePayoutsZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.approvalService.processApprovals(req.user!, {
      payoutIds: parsed.data.payout_ids,
      action: parsed.data.action,
      remarks: parsed.data.remarks,
    });
  }

  @RequirePermission('leads.manage')
  @Post('incentives/settle')
  @ApiOperation({ summary: 'Finalize daily incentive calculations into pending_approval settlement records' })
  settleIncentives(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = settleWorkDateZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.settlementService.settleWorkDate(req.user!, {
      workDate: parsed.data.work_date,
      mode: parsed.data.mode,
      agentIds: parsed.data.agent_ids,
    });
  }

  @RequirePermission('leads.manage')
  @Post('incentives/disburse')
  @ApiOperation({ summary: 'Record manual/reconciled disbursement for approved payouts' })
  disburseIncentives(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = disbursePayoutsZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.disbursementService.disbursePayouts(req.user!, {
      payoutIds: parsed.data.payout_ids,
      paymentReference: parsed.data.payment_reference,
      paymentMethod: parsed.data.payment_method,
    });
  }

  @RequirePermission('leads.manage')
  @Get('incentives/report')
  @ApiOperation({ summary: 'Get monthly incentive payroll reconciliation report' })
  getIncentiveReport(
    @Query('month') month: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    return this.reportsService.getMonthlyPayrollReconciliation(req.user!, targetMonth);
  }

  @RequirePermission('leads.my.page')
  @Get('incentives/beneficiaries')
  @ApiOperation({ summary: 'Get masked beneficiary bank/UPI details for an agent' })
  getBeneficiary(
    @Query('agent_id') agentIdRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const agentId = agentIdRaw ? Number(agentIdRaw) : Number(req.user!.id);
    return this.reportsService.getBeneficiary(req.user!, agentId);
  }

  @RequirePermission('leads.my.page')
  @Post('incentives/beneficiaries')
  @ApiOperation({ summary: 'Configure masked/encrypted beneficiary bank/UPI details' })
  upsertBeneficiary(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = upsertBeneficiaryZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.reportsService.upsertBeneficiary(req.user!, {
      agentId: parsed.data.agent_id ?? Number(req.user!.id),
      paymentMethod: parsed.data.payment_method,
      accountHolderName: parsed.data.account_holder_name,
      bankName: parsed.data.bank_name,
      accountNumber: parsed.data.account_number,
      ifscCode: parsed.data.ifsc_code,
      upiId: parsed.data.upi_id,
    });
  }
}
