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
import { LoansService } from './loans.service';

const createLoanSchema = z.object({
  userId: z.coerce.number().int().positive(),
  totalAmount: z.coerce.number().positive(),
  emiAmount: z.coerce.number().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalInstallments: z.coerce.number().int().positive().optional(),
  purpose: z.string().trim().max(255).optional(),
  autoApprove: z.boolean().default(true),
});

const createBonusSchema = z.object({
  userId: z.coerce.number().int().positive(),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(2).max(255),
});

@ApiTags('HRMS - Loans & Bonuses')
@Controller('hrms')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @RequirePermission('hr.payroll', 'hr.bonus_loans.page')
  @Get('loans')
  @ApiOperation({ summary: 'List employee loans' })
  listLoans() {
    return this.loansService.listLoans();
  }

  @RequirePermission('hr.payroll', 'hr.bonus_loans.page')
  @Post('loans')
  @ApiOperation({ summary: 'Create an employee loan' })
  createLoan(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = createLoanSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.loansService.createLoan(parsed.data, req.user!);
  }

  @RequirePermission('hr.payroll', 'admin.settings')
  @Patch('loans/:id/approve')
  @ApiOperation({ summary: 'Approve or reject a loan' })
  approveLoan(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { decision: 'Approved' | 'Rejected' },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.loansService.approveLoan(id, body.decision || 'Approved', req.user!);
  }

  @RequirePermission('hr.payroll', 'admin.settings')
  @Post('loans/:id/settle')
  @ApiOperation({ summary: 'Settle / close an active loan' })
  settleLoan(@Param('id', ParseIntPipe) id: number) {
    return this.loansService.settleLoan(id);
  }

  @RequirePermission('hr.payroll', 'hr.bonus_loans.page')
  @Get('loans/:id/repayments')
  @ApiOperation({ summary: 'List EMI deductions for a loan' })
  getRepayments(@Param('id', ParseIntPipe) id: number) {
    return this.loansService.getRepayments(id);
  }

  @RequirePermission('hr.payroll', 'hr.bonus_loans.page')
  @Get('bonuses')
  @ApiOperation({ summary: 'List employee bonuses' })
  listBonuses(@Query('year') year?: string, @Query('month') month?: string) {
    return this.loansService.listBonuses(
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
    );
  }

  @RequirePermission('hr.payroll', 'hr.bonus_loans.page')
  @Post('bonuses')
  @ApiOperation({ summary: 'Add a bonus for an employee for a payroll month' })
  addBonus(@Body() body: unknown) {
    const parsed = createBonusSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.loansService.addBonus(
      parsed.data.userId,
      parsed.data.year,
      parsed.data.month,
      parsed.data.amount,
      parsed.data.reason,
    );
  }
}
