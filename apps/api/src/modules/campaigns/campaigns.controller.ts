import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from '@dfbridge/validation';
import { createReadStream } from 'fs';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission } from '../../guards/decorators';
import {
  CampaignDeliveryService,
  type DeliveryUploadFileLike,
} from './campaign-delivery.service';
import { CampaignsService } from './campaigns.service';

const createCampaignSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(255),
  status: z.string().trim().max(20).optional(),
  startDate: z.string().trim().nullable().optional(),
  endDate: z.string().trim().nullable().optional(),
  totalLeads: z.coerce.number().int().min(0).nullable().optional(),
  pacingType: z.string().trim().max(20).nullable().optional(),
  pacingCount: z.coerce.number().int().min(0).nullable().optional(),
  cpc: z.coerce.number().min(0).nullable().optional(),
  cpl: z.coerce.number().min(0).nullable().optional(),
  cplCurrency: z.string().trim().max(8).nullable().optional(),
  campaignType: z.string().trim().max(40).nullable().optional(),
  deliveryFormat: z.string().trim().max(40).nullable().optional(),
  deliveryFormatOther: z.string().trim().max(40).nullable().optional(),
  targetedCountry: z.array(z.string()).optional(),
  jobTitle: z.string().trim().max(255).nullable().optional(),
  departments: z.array(z.string()).optional(),
  seniorityLevels: z.array(z.string()).optional(),
  industries: z.array(z.string()).optional(),
  employeeSizes: z.array(z.string()).optional(),
  revenueSizes: z.array(z.string()).optional(),
  instruction: z.string().trim().max(10000).nullable().optional(),
  customFields: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        type: z.string().trim().default('text'),
        value: z.string().default(''),
        options: z.array(z.string()).optional(),
      }),
    )
    .optional(),
});

@ApiTags('Campaigns - Management')
@Controller('campaigns')
export class CampaignsController {
  constructor(
    private readonly campaignsService: CampaignsService,
    private readonly campaignDeliveryService: CampaignDeliveryService,
  ) {}

  @RequirePermission('campaigns.view', 'campaigns.manage', 'campaigns.list.page')
  @Get()
  @ApiOperation({ summary: 'List campaigns with tab counts, period/search filters, and financial masking' })
  listCampaigns(
    @Req() req: AuthenticatedRequest,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.campaignsService.listCampaigns(req.user!, {
      status,
      search,
      dateFrom,
      dateTo,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 25,
    });
  }

  @RequirePermission('campaigns.dashboard', 'campaigns.dashboard.page', 'campaigns.view')
  @Get('dashboard')
  @ApiOperation({ summary: 'Get campaign dashboard summary' })
  getDashboard(@Req() req: AuthenticatedRequest) {
    return this.campaignsService.getDashboardSummary(req.user!);
  }

  @RequirePermission('campaigns.view', 'campaigns.manage', 'campaigns.create.page')
  @Get('options')
  @ApiOperation({ summary: 'Get campaign form dropdown options and client list' })
  getOptions(@Req() req: AuthenticatedRequest) {
    return this.campaignsService.getFormOptions(req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.create.page')
  @Get('code-preview')
  @ApiOperation({ summary: 'Preview next TG-<CLIENT_CODE>-<NNN> campaign code for a client' })
  codePreview(@Query('clientId', ParseIntPipe) clientId: number, @Req() req: AuthenticatedRequest) {
    return this.campaignsService.getCodePreview(clientId, req.user!);
  }

  @RequirePermission('campaigns.view', 'campaigns.manage', 'campaigns.details.page')
  @Get(':id')
  @ApiOperation({ summary: 'Get campaign details, notes, files, and lead stats' })
  getCampaign(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.campaignsService.getCampaignById(id, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.create.page')
  @Post()
  @ApiOperation({ summary: 'Create a new campaign with generated TG-* code' })
  createCampaign(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.campaignsService.createCampaign(parsed.data, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.manage_details.page')
  @Patch(':id')
  @ApiOperation({ summary: 'Update campaign details' })
  updateCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = createCampaignSchema.partial().safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.message);
    return this.campaignsService.updateCampaign(id, parsed.data, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.list.page')
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update campaign status (enforces form assignment before Live)' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignsService.setCampaignStatus(id, body.status, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.details.page')
  @Post(':id/notes')
  @ApiOperation({ summary: 'Add a note to a campaign' })
  addNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { noteText: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignsService.addCampaignNote(id, body.noteText, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.allocation.page')
  @Get(':id/allocation')
  @ApiOperation({ summary: 'Get campaign team, operations user, and daily target allocations' })
  getAllocation(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.campaignsService.getAllocation(id, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.allocation.page')
  @Put(':id/allocation')
  @ApiOperation({ summary: 'Save team and operations user assignments for a campaign' })
  saveAllocation(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { teamIds?: number[]; userIds?: number[] },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignsService.saveAllocation(
      id,
      Array.isArray(body.teamIds) ? body.teamIds : [],
      Array.isArray(body.userIds) ? body.userIds : [],
      req.user!,
    );
  }

  @RequirePermission('campaigns.manage', 'campaigns.allocation.page')
  @Put(':id/daily-targets')
  @ApiOperation({ summary: 'Save campaign daily targets' })
  saveDailyTargets(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { entries?: Array<{ targetDate: string; dailyTarget: number; notes?: string }> },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignsService.saveDailyTargets(
      id,
      Array.isArray(body.entries) ? body.entries : [],
      req.user!,
    );
  }

  @RequirePermission('campaigns.view')
  @Get(':id/delivery-files')
  @ApiOperation({ summary: 'List campaign delivery files and delivery status summary' })
  listDeliveryFiles(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignDeliveryService.listDeliveryFiles(id, req.user!);
  }

  @RequirePermission('campaigns.manage', 'campaigns.create', 'campaigns.edit')
  @Post(':id/delivery-files')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload a campaign delivery file' })
  uploadDeliveryFile(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: DeliveryUploadFileLike | undefined,
    @Body() body: { format?: string; notes?: string },
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('Delivery file is required.');
    }
    return this.campaignDeliveryService.uploadDeliveryFile(
      id,
      file,
      body?.format ?? null,
      body?.notes ?? null,
      req.user!,
      req.ip,
    );
  }

  @RequirePermission('campaigns.view')
  @Get(':id/delivery-files/:fileId/download')
  @ApiOperation({ summary: 'Download a campaign delivery file with authorization' })
  async downloadDeliveryFile(
    @Param('id', ParseIntPipe) id: number,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.campaignDeliveryService.downloadDeliveryFile(
      id,
      fileId,
      req.user!,
      req.ip,
    );
    const safeFilename = result.filename.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    return new StreamableFile(createReadStream(result.absolutePath));
  }
}
