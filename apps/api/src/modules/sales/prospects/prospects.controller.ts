import {
  BadRequestException,
  Body,
  Controller,
  Delete,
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
import { ConversionService } from '../conversion/conversion.service';
import { ProspectsService } from './prospects.service';

const prospectSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  website: z.string().trim().max(255).optional(),
  industry: z.string().trim().max(120).optional(),
  companySize: z.string().trim().max(60).optional(),
  country: z.string().trim().max(120).optional(),
  contactName: z.string().trim().max(180).optional(),
  contactJobTitle: z.string().trim().max(120).optional(),
  contactEmail: z.string().trim().max(255).optional(),
  contactPhone: z.string().trim().max(50).optional(),
  linkedinUrl: z.string().trim().max(255).optional(),
  salesManagerId: z.coerce.number().int().positive().nullable().optional(),
  leadSource: z.string().trim().max(40).optional(),
  status: z.string().trim().max(40).optional(),
  priority: z.string().trim().max(20).optional(),
  nextFollowUpAt: z.string().trim().nullable().optional(),
  expectedOpportunitySize: z.coerce.number().min(0).nullable().optional(),
  notes: z.string().trim().max(5000).optional(),
});

const activitySchema = z.object({
  status: z.string().trim().min(1).max(40),
  comment: z.string().trim().min(1).max(2000),
  nextFollowUpAt: z.string().trim().nullable().optional(),
});

@ApiTags('Sales - Prospects & Accounts')
@Controller('sales')
export class ProspectsController {
  constructor(
    private readonly prospectsService: ProspectsService,
    private readonly conversionService: ConversionService,
  ) {}

  @RequirePermission('sales.access', 'sales.leads.page')
  @Get('prospects')
  @ApiOperation({ summary: 'List scoped sales prospects with search, status, priority, due filters' })
  listProspects(
    @Req() req: AuthenticatedRequest,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('due') due?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.prospectsService.listProspects(req.user!, {
      q,
      status,
      priority,
      due,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 25,
    });
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Post('prospects/check-duplicate')
  @ApiOperation({ summary: 'Check duplicate prospects by company, website domain, email, or LinkedIn' })
  checkDuplicates(
    @Body()
    body: {
      companyName?: string;
      website?: string;
      contactEmail?: string;
      linkedinUrl?: string;
      excludeId?: number;
    },
  ) {
    return this.prospectsService.findDuplicates(body, Number(body.excludeId || 0));
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Get('prospects/:id')
  @ApiOperation({ summary: 'Get prospect detail and activity history' })
  getProspect(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.prospectsService.getProspectById(id, req.user!);
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Post('prospects')
  @ApiOperation({ summary: 'Create a new sales prospect' })
  createProspect(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = prospectSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.prospectsService.createProspect(parsed.data, req.user!);
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Patch('prospects/:id')
  @ApiOperation({ summary: 'Update a sales prospect' })
  updateProspect(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = prospectSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.prospectsService.updateProspect(id, parsed.data, req.user!);
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Post('prospects/:id/activities')
  @ApiOperation({ summary: 'Log sales activity, status transition, and next follow-up' })
  addActivity(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = activitySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.prospectsService.addActivity(id, parsed.data, req.user!);
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Post('prospects/:id/convert')
  @ApiOperation({ summary: 'Convert Closed Won prospect to Client (Manager/Director/Admin only)' })
  convertToClient(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.conversionService.convertToClient(id, req.user!);
  }

  @RequirePermission('sales.access', 'sales.leads.page')
  @Delete('prospects/:id')
  @ApiOperation({ summary: 'Delete an unconverted prospect within user scope' })
  deleteProspect(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.prospectsService.deleteProspect(id, req.user!);
  }

  @RequirePermission('sales.access', 'sales.accounts.page')
  @Get('accounts')
  @ApiOperation({ summary: 'List converted client accounts within user sales scope' })
  listAccounts(@Req() req: AuthenticatedRequest) {
    return this.prospectsService.listAccounts(req.user!);
  }
}
