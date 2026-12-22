import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import {
  ALLOWED_DELIVERY_STATUSES,
  ALLOWED_EMAIL_STATUSES,
  MarketingService,
} from './marketing.service';

const updateEmailLeadZ = z.object({
  email_status: z.enum(ALLOWED_EMAIL_STATUSES),
  email_status_comment: z.string().trim().max(2000).nullable().optional(),
  first_name: z.string().trim().max(120).nullable().optional(),
  last_name: z.string().trim().max(120).nullable().optional(),
  job_title: z.string().trim().max(200).nullable().optional(),
  email: z.string().trim().max(200).nullable().optional(),
  company_name: z.string().trim().max(200).nullable().optional(),
});

const updateDeliveryZ = z.object({
  client_delivery_status: z.enum(ALLOWED_DELIVERY_STATUSES),
  comment: z.string().trim().max(1000).nullable().optional(),
});

@ApiTags('Marketing Operations & Delivery')
@Controller('marketing')
export class MarketingController {
  constructor(private readonly marketingService: MarketingService) {}

  @RequirePermission('leads.email.page')
  @Get('dashboard')
  @ApiOperation({ summary: 'Get Marketing Operations & Delivery dashboard metrics' })
  getDashboard(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketingService.getDashboard(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      dateFrom,
      dateTo,
    });
  }

  @RequirePermission('leads.email.page')
  @Get('email-leads')
  @ApiOperation({ summary: 'Get legacy Email Marketing lead verification directory' })
  getEmailLeads(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('email_status') emailStatus: string | undefined,
    @Query('qa_status') qaStatus: string | undefined,
    @Query('delivery_status') deliveryStatus: string | undefined,
    @Query('search') search: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketingService.getEmailLeads(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      emailStatus,
      qaStatus,
      deliveryStatus,
      search,
      dateFrom,
      dateTo,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 25,
    });
  }

  @RequirePermission('leads.email.page')
  @Patch('email-leads/:leadId')
  @ApiOperation({ summary: 'Update email verification status and handle Bounced auto-disqualification' })
  updateEmailLead(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateEmailLeadZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.marketingService.updateEmailLead(req.user!, leadId, parsed.data);
  }

  @RequirePermission('leads.manage')
  @Patch('leads/:leadId/delivery')
  @ApiOperation({ summary: 'Explicitly update client_delivery_status with audit logging' })
  updateDeliveryStatus(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = updateDeliveryZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.marketingService.updateDeliveryStatus(req.user!, leadId, parsed.data);
  }
}
