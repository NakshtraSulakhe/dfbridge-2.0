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
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import * as fs from 'node:fs';
import { z } from '@dfbridge/validation';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { RequirePermission, RequireRole } from '../../guards/decorators';
import { RECORDING_MAX_BYTES, type UploadedFileLike } from './lead-storage.service';
import { BULK_ZIP_MAX_BYTES, LeadsBulkService } from './leads-bulk.service';
import { LeadsDuplicatesService } from './leads-duplicates.service';
import { LeadsEntryService } from './leads-entry.service';
import { LeadsExportService } from './leads-export.service';
import { LeadsMyService } from './leads-my.service';
import { LeadsPurgeService } from './leads-purge.service';

const checkDuplicateZ = z.object({
  campaignId: z.coerce.number().int().positive(),
  values: z.record(z.unknown()).default({}),
});

const duplicateSearchZ = z.object({
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().optional(),
  company_name: z.string().optional(),
  search: z.string().optional(),
  campaign_id: z.coerce.number().int().min(0).optional(),
  all_data: z.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const resolveDuplicateZ = z.object({
  qa_status: z.string().trim().min(1),
  qa_comment: z.string().trim().min(1).max(2000),
});

const checkDomainSuppZ = z.object({
  campaignId: z.coerce.number().int().positive(),
  domain: z.string().trim().min(1),
  days: z.coerce.number().int().min(1).max(365).optional(),
});

const leadExportZ = z.object({
  campaignId: z.coerce.number().int().min(0).optional(),
  agentId: z.coerce.number().int().min(0).optional(),
  clientCode: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  qaStatus: z.string().optional(),
  clientDeliveryStatus: z.string().optional(),
  formDone: z.string().optional(),
  search: z.string().optional(),
  columns: z.array(z.string()).optional(),
  mode: z.enum(['full', 'qa']).optional(),
  async: z.boolean().optional(),
});

const singleLeadDeleteZ = z.object({
  confirmText: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500),
  deleteFiles: z.boolean().optional(),
});

const globalPurgeZ = z.object({
  confirmText: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500),
  previewSnapshotHash: z.string().trim().min(10),
  finalConfirmed: z.boolean(),
  deleteFiles: z.boolean().optional(),
});

@ApiTags('Leads - Agent Entry')
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leadsEntryService: LeadsEntryService,
    private readonly leadsMyService: LeadsMyService,
    private readonly leadsDuplicatesService: LeadsDuplicatesService,
    private readonly leadsBulkService: LeadsBulkService,
    private readonly leadsExportService: LeadsExportService,
    private readonly leadsPurgeService: LeadsPurgeService,
  ) {}

  @RequirePermission('leads.entry', 'leads.entry.page')
  @Get('entry/campaigns')
  @ApiOperation({ summary: 'List authorized Active/Live campaigns with assigned form & dynamic table' })
  listEntryCampaigns(@Req() req: AuthenticatedRequest) {
    return this.leadsEntryService.listAuthorizedEntryCampaigns(req.user!);
  }

  @RequirePermission('leads.entry', 'leads.entry.page')
  @Get('entry/campaigns/:campaignId/form')
  @ApiOperation({ summary: 'Get authorized campaign entry form schema and rules' })
  getEntryForm(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsEntryService.getCampaignEntryForm(campaignId, req.user!);
  }

  @RequirePermission(
    'leads.entry',
    'leads.entry.page',
    'leads.check_duplicates.endpoint',
    'leads.manage',
  )
  @Post('entry/check-duplicate')
  @ApiOperation({ summary: 'Run legacy duplicate limits & 90-day client domain suppression check' })
  checkDuplicates(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = checkDuplicateZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.leadsEntryService.checkDuplicates(
      parsed.data.campaignId,
      parsed.data.values,
      req.user!,
    );
  }

  @RequirePermission('leads.entry', 'leads.entry.page')
  @Post('entry')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        fileSize: RECORDING_MAX_BYTES,
        files: 15,
      },
    }),
  )
  @ApiOperation({ summary: 'Submit a new lead with dynamic fields, recording & file uploads' })
  submitLead(
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: UploadedFileLike[] | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const rawCampaignId = body?.campaignId ?? body?.campaign_id;
    const campaignId = Number(rawCampaignId);
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      throw new BadRequestException('Valid campaignId is required');
    }

    let values: Record<string, unknown> = {};
    if (typeof body?.values === 'string') {
      try {
        values = JSON.parse(body.values);
      } catch {
        throw new BadRequestException('Invalid JSON in values field');
      }
    } else if (body?.values && typeof body.values === 'object' && !Array.isArray(body.values)) {
      values = body.values as Record<string, unknown>;
    } else {
      // Flat form fields (excluding campaignId/campaign_id)
      for (const [k, v] of Object.entries(body || {})) {
        if (k === 'campaignId' || k === 'campaign_id') continue;
        values[k] = v;
      }
    }

    const ipHeader = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(ipHeader) ? ipHeader[0] : ipHeader)?.split(',')[0]?.trim() ||
      req.ip ||
      null;

    return this.leadsEntryService.submitLead(
      campaignId,
      values,
      files || [],
      req.user!,
      ipAddress,
    );
  }

  @RequirePermission('leads.my', 'leads.my.page')
  @Get('my')
  @ApiOperation({ summary: 'List My Leads with legacy ownership scoping, filters, sorting & pagination' })
  listMyLeads(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('search') search: string | undefined,
    @Query('qa_status') qaStatus: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsMyService.listMyLeads(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      search,
      qaStatus,
      dateFrom,
      dateTo,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 10,
      sortBy,
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
  }

  @RequirePermission('leads.manage', 'leads.list.page')
  @Get('manage')
  @ApiOperation({ summary: 'Legacy leads-edit.php global management listing with role-based scoping' })
  listManageLeads(
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('client_code') clientCode: string | undefined,
    @Query('agent_id') agentIdRaw: string | undefined,
    @Query('vendor_id') vendorIdRaw: string | undefined,
    @Query('search') search: string | undefined,
    @Query('qa_status') qaStatus: string | undefined,
    @Query('client_delivery_status') clientDeliveryStatus: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsMyService.listManageLeads(req.user!, {
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      clientCode,
      agentId: agentIdRaw ? Number(agentIdRaw) : undefined,
      vendorId: vendorIdRaw ? Number(vendorIdRaw) : undefined,
      search,
      qaStatus,
      clientDeliveryStatus,
      dateFrom,
      dateTo,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 25,
      sortBy,
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
  }

  @RequirePermission(
    'leads.view',
    'leads.entry',
    'leads.my',
    'leads.manage',
    'files.download.endpoint',
  )
  @Get('files/:fileId')
  @ApiOperation({ summary: 'Authenticated download of a lead attachment or call recording' })
  async downloadLeadFile(
    @Param('fileId', ParseIntPipe) fileId: number,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.leadsEntryService.getAuthorizedLeadFile(fileId, req.user!);
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${file.filename.replace(/"/g, '')}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    const stream = fs.createReadStream(file.absolutePath);
    return new StreamableFile(stream);
  }

  @RequirePermission(
    'leads.check_duplicates.endpoint',
    'leads.entry',
    'leads.manage',
    'qa.access',
  )
  @Post('duplicates/search')
  @ApiOperation({ summary: 'Legacy check_duplicates.php live duplicate search with role/client/vendor scoping' })
  searchDuplicates(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = duplicateSearchZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.leadsDuplicatesService.searchDuplicates(req.user!, parsed.data);
  }

  @RequirePermission('leads.manage', 'leads.view', 'qa.access')
  @Get('duplicates/queue')
  @ApiOperation({ summary: 'List Duplicate and Duplicate/Supp flagged leads with summary counts' })
  listDuplicateQueue(
    @Query('qa_status') qaStatus: string | undefined,
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('search') search: string | undefined,
    @Query('date_from') dateFrom: string | undefined,
    @Query('date_to') dateTo: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsDuplicatesService.listDuplicateQueue(req.user!, {
      qaStatus,
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      search,
      dateFrom,
      dateTo,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 20,
      sortBy,
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
  }

  @RequirePermission('leads.manage', 'qa.access')
  @Patch('duplicates/:id/resolve')
  @ApiOperation({ summary: 'Authorized QA/operations review & override of Duplicate / Duplicate/Supp leads' })
  resolveDuplicate(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = resolveDuplicateZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.leadsDuplicatesService.resolveDuplicateLead(id, req.user!, parsed.data);
  }

  @RequirePermission('leads.manage', 'leads.view', 'qa.access', 'campaigns.view')
  @Get('suppression')
  @ApiOperation({ summary: 'List active 90-day client Delivered domain suppressions and campaign suppression files' })
  listSuppression(
    @Query('client_id') clientIdRaw: string | undefined,
    @Query('campaign_id') campaignIdRaw: string | undefined,
    @Query('search') search: string | undefined,
    @Query('days') daysRaw: string | undefined,
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Query('sort_by') sortBy: string | undefined,
    @Query('sort_dir') sortDir: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsDuplicatesService.listSuppressionEntries(req.user!, {
      clientId: clientIdRaw ? Number(clientIdRaw) : undefined,
      campaignId: campaignIdRaw ? Number(campaignIdRaw) : undefined,
      search,
      days: daysRaw ? Number(daysRaw) : 90,
      page: pageRaw ? Number(pageRaw) : 1,
      perPage: perPageRaw ? Number(perPageRaw) : 20,
      sortBy,
      sortDir: sortDir === 'asc' ? 'asc' : 'desc',
    });
  }

  @RequirePermission('leads.entry', 'leads.manage', 'leads.check_duplicates.endpoint', 'qa.access')
  @Post('suppression/check-domain')
  @ApiOperation({ summary: 'Check if a domain/email/website is suppressed for a campaign client within 90 days' })
  checkDomainSuppression(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = checkDomainSuppZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    return this.leadsDuplicatesService.checkDomainSuppression(
      req.user!,
      parsed.data.campaignId,
      parsed.data.domain,
      parsed.data.days,
    );
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Get('bulk-upload/campaigns')
  @ApiOperation({ summary: 'List authorized Active/Live campaigns for bulk upload' })
  listBulkCampaigns(@Req() req: AuthenticatedRequest) {
    return this.leadsBulkService.listAuthorizedBulkCampaigns(req.user!);
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Get('bulk-upload/campaigns/:campaignId/meta')
  @ApiOperation({ summary: 'Get campaign bulk upload 15 base fields, custom fields & duplicate rules' })
  getBulkMeta(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsBulkService.getBulkCampaignMeta(campaignId, req.user!);
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Get('bulk-upload/campaigns/:campaignId/template')
  @ApiOperation({ summary: 'Download campaign-specific CSV or XLSX bulk upload template' })
  async downloadBulkTemplate(
    @Param('campaignId', ParseIntPipe) campaignId: number,
    @Query('format') formatRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const format = (formatRaw || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    const tpl = await this.leadsBulkService.generateTemplate(campaignId, format, req.user!);
    res.set({
      'Content-Type': tpl.mimeType,
      'Content-Disposition': `attachment; filename="${tpl.filename}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(tpl.buffer);
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Post('bulk-upload')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        fileSize: BULK_ZIP_MAX_BYTES,
        files: 2,
      },
    }),
  )
  @ApiOperation({ summary: 'Upload CSV/XLSX leads + optional recording ZIP with partial-success processing' })
  uploadBulkLeads(
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: UploadedFileLike[] | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const campaignId = Number(body?.campaignId ?? body?.campaign_id);
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      throw new BadRequestException('Valid campaignId is required');
    }

    const csvFile = (files || []).find(
      (f) => f.fieldname === 'csv_file' || f.fieldname === 'file',
    );
    if (!csvFile) {
      throw new BadRequestException('Spreadsheet file (csv_file) is required');
    }
    const zipFile = (files || []).find((f) => f.fieldname === 'recordings_zip') || null;
    const idempotencyKey =
      typeof body?.idempotency_key === 'string' && body.idempotency_key.trim()
        ? body.idempotency_key.trim()
        : undefined;

    const ipHeader = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(ipHeader) ? ipHeader[0] : ipHeader)?.split(',')[0]?.trim() ||
      req.ip ||
      null;

    return this.leadsBulkService.processBulkUpload(
      campaignId,
      csvFile,
      zipFile,
      req.user!,
      idempotencyKey,
      ipAddress,
    );
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Get('bulk-upload/runs')
  @ApiOperation({ summary: 'List bulk upload run history scoped to user or privileged roles' })
  listBulkRuns(
    @Query('page') pageRaw: string | undefined,
    @Query('per_page') perPageRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsBulkService.listUploadRuns(
      req.user!,
      pageRaw ? Number(pageRaw) : 1,
      perPageRaw ? Number(perPageRaw) : 20,
    );
  }

  @RequirePermission('leads.bulk_upload', 'leads.bulk.page')
  @Get('bulk-upload/runs/:runId/rejections')
  @ApiOperation({ summary: 'Download rejection report (CSV or XLSX) for an authorized upload run' })
  async downloadRejectionReport(
    @Param('runId', ParseIntPipe) runId: number,
    @Query('format') formatRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const format = (formatRaw || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    const report = await this.leadsBulkService.getRejectionReport(runId, format, req.user!);
    res.set({
      'Content-Type': report.mimeType,
      'Content-Disposition': `attachment; filename="${report.filename}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(report.buffer);
  }

  @RequirePermission('leads.export', 'leads.export.page')
  @Get('export/options')
  @ApiOperation({ summary: 'Get permitted export filters, campaigns & role-scoped columns' })
  getExportOptions(@Req() req: AuthenticatedRequest) {
    return this.leadsExportService.getExportOptions(req.user!);
  }

  @RequirePermission('leads.export', 'leads.export.page')
  @Post('export')
  @ApiOperation({ summary: 'Export matching leads to UTF-8 BOM CSV or async export job' })
  async exportLeads(
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = leadExportZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    const ipHeader = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(ipHeader) ? ipHeader[0] : ipHeader)?.split(',')[0]?.trim() ||
      req.ip ||
      null;

    const result = await this.leadsExportService.exportLeads(req.user!, parsed.data, ipAddress);
    if (result.mode === 'async') {
      return result;
    }

    res.set({
      'Content-Type': 'text/csv; charset=UTF-8',
      'Content-Disposition': `attachment; filename="${result.filename}"`,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(result.buffer);
  }

  @RequirePermission('leads.export', 'leads.export.page')
  @Get('export/jobs/:jobId')
  @ApiOperation({ summary: 'Download completed async lead export CSV (owner or admin only)' })
  async downloadExportJob(
    @Param('jobId') jobId: string,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.leadsExportService.downloadExportJob(jobId, req.user!);
    res.set({
      'Content-Type': 'text/csv; charset=UTF-8',
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(file.buffer);
  }

  @RequirePermission('leads.purge', 'leads.purge.page')
  @Get('purge/preview')
  @ApiOperation({ summary: 'Read-only dry-run preview of global lead purge counts and retained records' })
  previewGlobalPurge(@Req() req: AuthenticatedRequest) {
    return this.leadsPurgeService.previewGlobalPurge(req.user!);
  }

  @RequirePermission('leads.purge', 'leads.purge.page')
  @Get('purge/audits')
  @ApiOperation({ summary: 'List durable lead deletion and global purge audit records' })
  listPurgeAudits(@Req() req: AuthenticatedRequest) {
    return this.leadsPurgeService.listPurgeAudits(req.user!);
  }

  @RequirePermission('leads.purge', 'leads.purge.page')
  @Post('purge')
  @ApiOperation({ summary: 'Execute global lead purge with dry-run snapshot verification, DELETE ALL & reason' })
  executeGlobalPurge(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = globalPurgeZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    const ipHeader = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(ipHeader) ? ipHeader[0] : ipHeader)?.split(',')[0]?.trim() ||
      req.ip ||
      null;
    return this.leadsPurgeService.executeGlobalPurge(parsed.data, req.user!, ipAddress);
  }

  @RequirePermission('leads.details.page', 'leads.view', 'leads.my', 'leads.manage', 'qa.access')
  @Get(':id')
  @ApiOperation({ summary: 'Get full lead details, dynamic table row, attachments & permitted activity' })
  getLeadDetails(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.leadsMyService.getLeadDetails(id, req.user!);
  }

  @RequirePermission('leads.my', 'leads.my.page', 'leads.manage')
  @Patch(':id')
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        fileSize: RECORDING_MAX_BYTES,
        files: 15,
      },
    }),
  )
  @ApiOperation({ summary: 'Update permitted lead fields, custom schema values & attachments' })
  updateLead(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: UploadedFileLike[] | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    let values: Record<string, unknown> = {};
    if (typeof body?.values === 'string') {
      try {
        values = JSON.parse(body.values);
      } catch {
        throw new BadRequestException('Invalid JSON in values field');
      }
    } else if (body?.values && typeof body.values === 'object' && !Array.isArray(body.values)) {
      values = body.values as Record<string, unknown>;
    } else {
      for (const [k, v] of Object.entries(body || {})) {
        if (k === 'deleteFileIds' || k === 'delete_file_ids') continue;
        values[k] = v;
      }
    }

    let deleteFileIds: number[] = [];
    const rawDel = body?.deleteFileIds ?? body?.delete_file_ids;
    if (typeof rawDel === 'string') {
      try {
        const parsed = JSON.parse(rawDel);
        if (Array.isArray(parsed)) deleteFileIds = parsed.map(Number).filter(Number.isInteger);
      } catch {
        deleteFileIds = rawDel.split(',').map((s) => Number(s.trim())).filter(Number.isInteger);
      }
    } else if (Array.isArray(rawDel)) {
      deleteFileIds = rawDel.map(Number).filter(Number.isInteger);
    }

    return this.leadsMyService.updateLead(id, values, files || [], deleteFileIds, req.user!);
  }

  @RequireRole('admin', 'director', 'manager_director', 'operations_director')
  @Delete(':id')
  @ApiOperation({ summary: 'Permanently delete a single lead with typed confirmation, reason & durable audit' })
  deleteSingleLead(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = singleLeadDeleteZ.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.message);
    }
    const ipHeader = req.headers['x-forwarded-for'];
    const ipAddress =
      (Array.isArray(ipHeader) ? ipHeader[0] : ipHeader)?.split(',')[0]?.trim() ||
      req.ip ||
      null;
    return this.leadsPurgeService.deleteSingleLead(id, parsed.data, req.user!, ipAddress);
  }
}
