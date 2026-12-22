import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './access/access.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { AuthGuard } from './guards/auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { HealthModule } from './health/health.module';
import { HrmsModule } from './modules/hrms/hrms.module';
import { SalesModule } from './modules/sales/sales.module';
import { ClientsModule } from './modules/clients/clients.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { FormsModule } from './modules/forms/forms.module';
import { LeadsModule } from './modules/leads/leads.module';
import { QaModule } from './modules/qa/qa.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { ProductivityModule } from './modules/productivity/productivity.module';
import { RevenueModule } from './modules/revenue/revenue.module';
import { QueuesModule } from './queues/queues.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RATE_LIMIT_TTL_MS || 60000),
        limit: Number(process.env.RATE_LIMIT_MAX || 120),
      },
    ]),
    DatabaseModule,
    QueuesModule,
    AccessModule,
    AuthModule,
    HealthModule,
    HrmsModule,
    SalesModule,
    ClientsModule,
    CampaignsModule,
    MarketingModule,
    ProductivityModule,
    RevenueModule,
    FormsModule,
    LeadsModule,
    QaModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
