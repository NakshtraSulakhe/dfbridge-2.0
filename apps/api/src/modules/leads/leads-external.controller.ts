import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createReadStream } from 'node:fs';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../guards/auth.guard';
import { Public, RequireRole } from '../../guards/decorators';
import { LeadsExternalService } from './leads-external.service';

function extractSecretFromRequest(req: Request): string | null {
  const headerSecret =
    (req.headers['x-webhook-secret'] as string | undefined) ||
    (req.headers['x-api-key'] as string | undefined);
  if (headerSecret) return headerSecret;

  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }

  const querySecret = req.query?.secret;
  if (typeof querySecret === 'string' && querySecret.trim()) {
    return querySecret.trim();
  }

  return null;
}

function extractExternalToken(req: Request): string | null {
  const apiKey = req.headers['x-api-key'];
  if (typeof apiKey === 'string' && apiKey.trim()) return apiKey.trim();

  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

@ApiTags('Webhooks')
@Controller('webhooks')
export class LeadsWebhooksController {
  constructor(private readonly leadsExternalService: LeadsExternalService) {}

  @Public()
  @Post('leads')
  @ApiOperation({ summary: 'Hardened inbound webhook for single or batch lead upsert' })
  ingestLeads(@Req() req: Request, @Body() body: unknown) {
    const providedSecret = extractSecretFromRequest(req);
    const idempotencyKey =
      (req.headers['idempotency-key'] as string | undefined) ||
      (req.headers['x-idempotency-key'] as string | undefined) ||
      null;

    return this.leadsExternalService.processWebhookLeads({
      providedSecret,
      body,
      idempotencyKey,
      ipAddress: req.ip,
    });
  }
}

@ApiTags('External API')
@Controller('external')
export class LeadsExternalController {
  constructor(private readonly leadsExternalService: LeadsExternalService) {}

  @RequireRole('admin')
  @Post('keys')
  @ApiOperation({ summary: 'Create a scoped external API key (admin only)' })
  createKey(
    @Body()
    body: {
      keyName: string;
      clientId?: number | null;
      campaignIds?: number[] | null;
      scopes?: string[];
      expiresInDays?: number | null;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsExternalService.createApiKey(body, req.user!, req.ip);
  }

  @RequireRole('admin')
  @Get('keys')
  @ApiOperation({ summary: 'List external API keys (masked, admin only)' })
  listKeys() {
    return this.leadsExternalService.listApiKeys();
  }

  @RequireRole('admin')
  @Patch('keys/:id/revoke')
  @ApiOperation({ summary: 'Revoke an external API key (admin only)' })
  revokeKey(@Param('id', ParseIntPipe) id: number, @Req() req: AuthenticatedRequest) {
    return this.leadsExternalService.revokeApiKey(id, req.user!, req.ip);
  }

  @Public()
  @Get('leads')
  @ApiOperation({ summary: 'Scoped external lead listing (replaces legacy get_leads.php)' })
  async getLeads(
    @Req() req: Request,
    @Query('client_code') client_code?: string,
    @Query('client_id') client_id?: string,
    @Query('lead_id') lead_id?: string,
    @Query('campaign_id') campaign_id?: string,
    @Query('qa_status') qa_status?: string,
    @Query('client_delivery_status') client_delivery_status?: string,
    @Query('date_from') date_from?: string,
    @Query('date_to') date_to?: string,
    @Query('days') days?: string,
    @Query('search') search?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const key = await this.leadsExternalService.authenticateExternalKey(
      extractExternalToken(req),
      'leads:read',
    );
    return this.leadsExternalService.getExternalLeads(
      key,
      {
        client_code,
        client_id: client_id ? Number(client_id) : undefined,
        lead_id,
        campaign_id: campaign_id ? Number(campaign_id) : undefined,
        qa_status,
        client_delivery_status,
        date_from,
        date_to,
        days: days ? Number(days) : undefined,
        search: search || q,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      },
      req.ip,
    );
  }

  @Public()
  @Get('leads/:ref')
  @ApiOperation({ summary: 'Scoped external single lead lookup (replaces legacy get_lead.php)' })
  async getLeadByRef(@Req() req: Request, @Param('ref') ref: string) {
    const key = await this.leadsExternalService.authenticateExternalKey(
      extractExternalToken(req),
      'leads:read',
    );
    return this.leadsExternalService.getExternalLeadByRef(key, ref, req.ip);
  }

  @Public()
  @Get('clients')
  @ApiOperation({ summary: 'Scoped external client listing (replaces legacy get_clients.php)' })
  async getClients(
    @Req() req: Request,
    @Query('client_code') client_code?: string,
    @Query('client_id') client_id?: string,
    @Query('search') search?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const key = await this.leadsExternalService.authenticateExternalKey(
      extractExternalToken(req),
      'clients:read',
    );
    return this.leadsExternalService.getExternalClients(key, {
      client_code,
      client_id: client_id ? Number(client_id) : undefined,
      search: search || q,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Public()
  @Get('clients/:clientCode/campaigns')
  @ApiOperation({
    summary: 'Scoped external client campaigns (replaces legacy get_client_campaigns.php)',
  })
  async getClientCampaigns(
    @Req() req: Request,
    @Param('clientCode') clientCode: string,
  ) {
    const key = await this.leadsExternalService.authenticateExternalKey(
      extractExternalToken(req),
      'clients:read',
    );
    return this.leadsExternalService.getExternalClientCampaigns(key, clientCode);
  }

  @Public()
  @Get('recordings/:fileId')
  @ApiOperation({
    summary: 'Scoped external recording stream (replaces legacy get_recording.php)',
  })
  async getRecording(
    @Req() req: Request,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const key = await this.leadsExternalService.authenticateExternalKey(
      extractExternalToken(req),
      'recordings:read',
    );
    const result = await this.leadsExternalService.getExternalRecording(key, fileId, req.ip);
    const safeFilename = result.filename.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
    return new StreamableFile(createReadStream(result.absolutePath));
  }
}
