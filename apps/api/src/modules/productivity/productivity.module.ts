import { Module } from '@nestjs/common';
import { DailyIncentiveService } from './daily-incentive.service';
import { IncentiveApprovalService } from './incentive-approval.service';
import { IncentiveDisbursementService } from './incentive-disbursement.service';
import { IncentiveHistoryService } from './incentive-history.service';
import { IncentiveReportsService } from './incentive-reports.service';
import { IncentiveSettlementService } from './incentive-settlement.service';
import { MonthlyIncentiveService } from './monthly-incentive.service';
import { ProductivityController } from './productivity.controller';
import { ProductivityService } from './productivity.service';
import { ProductivityTargetsService } from './productivity-targets.service';

@Module({
  controllers: [ProductivityController],
  providers: [ProductivityService, ProductivityTargetsService, DailyIncentiveService, MonthlyIncentiveService, IncentiveHistoryService, IncentiveApprovalService, IncentiveSettlementService, IncentiveDisbursementService, IncentiveReportsService],
  exports: [ProductivityService, ProductivityTargetsService, DailyIncentiveService, MonthlyIncentiveService, IncentiveHistoryService, IncentiveApprovalService, IncentiveSettlementService, IncentiveDisbursementService, IncentiveReportsService],
})
export class ProductivityModule {}
