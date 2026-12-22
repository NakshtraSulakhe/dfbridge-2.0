import { Module } from '@nestjs/common';
import { SalesModule } from '../sales/sales.module';
import { RevenueCalculationService } from './revenue-calculation.service';
import { RevenueController } from './revenue.controller';
import { RevenueService } from './revenue.service';

@Module({
  imports: [SalesModule],
  controllers: [RevenueController],
  providers: [RevenueCalculationService, RevenueService],
  exports: [RevenueCalculationService, RevenueService],
})
export class RevenueModule {}
