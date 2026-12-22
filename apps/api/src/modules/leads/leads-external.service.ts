import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { DynamicTableService } from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';

export interface ExternalKeyContext {
  id: number;
  keyName: string;
  clientId: number | null;
  campaignIds: number[] | null;
  scopes: string[];
}

export interface WebhookLeadResult {
  status: 'success';
  processed_count: number;
  idempotent_replay?: boolean;
  leads: Array<{ lead_id: string; id: number; action: 'inserted' | 'updated' }>;
  errors: Array<{ index: number; error: string }>;
}

const VALID_SCOPES = new Set(['leads:read', 'clients:read', 'recordings:read']);

@Injectable()
export class LeadsExternalService extends BaseRepository {
  private readonly webhookRateMap = new Map<string, number[]>();
  private readonly idempotencyCache = new Map<
    string,
    { expiresAt: number; payload: WebhookLeadResult }
  >();
  private tableEnsured = false;

  constructor(
    private readonly dynamicTableService: DynamicTableService,
    private readonly leadStorageService: LeadStorageService,
  ) {
    super();
  }

  async ensureExternalApiKeysTable(): Promise<void> {
    if (this.tableEnsured) return;
    await this.execute(
      `CREATE TABLE IF NOT EXISTS external_api_keys (
        id INT AUTO_INCREMENT PRIMARY KEY,
        key_name VARCHAR(120) NOT NULL,
        key_prefix VARCHAR(16) NOT NULL,
        key_hash CHAR(64) NOT NULL UNIQUE,
        client_id INT NULL,
        campaign_ids_json TEXT NULL,
        scopes_json TEXT NOT NULL,
        created_by INT NULL,
        expires_at DATETIME NULL,
        revoked_at DATETIME NULL,
        last_used_at DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_ext_keys_client (client_id),
        INDEX idx_ext_keys_revoked (revoked_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    this.tableEnsured = true;
  }

  private hashKey(rawKey: string): string {
    return crypto.createHash('sha256').update(rawKey, 'utf8').digest('hex');
  }

  private safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  private enforceWebhookRateLimit(clientIp: string): void {
    const maxPerMinute = Number(process.env.WEBHOOK_RATE_LIMIT_PER_MIN || 60);
    const now = Date.now();
    const windowStart = now - 60_000;
    const key = clientIp || 'unknown';
    const recent = (this.webhookRateMap.get(key) || []).filter((ts) => ts > windowStart);
    if (recent.length >= maxPerMinute) {
      throw new HttpException(
        'Webhook rate limit exceeded. Please retry later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.webhookRateMap.set(key, recent);
  }

  private async writeAuditLog(params: {
    entityType: string;
    entityId: number;
    action: string;
    remarks: string;
    userId?: number | null;
    moduleSource: string;
    ipAddress?: string | null;
  }): Promise<void> {
    await this.execute(
      `INSERT INTO dbms_audit_logs
       (entity_type, entity_id, action, field_name, old_value, new_value, remarks, user_id, module_source, ip_address)
       VALUES (?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?)`,
      [
        params.entityType,
        params.entityId,
        params.action,
        params.remarks.slice(0, 500),
        params.userId ?? null,
        params.moduleSource,
        params.ipAddress ?? null,
      ],
    );
  }

  async createApiKey(
    input: {
      keyName: string;
      clientId?: number | null;
      campaignIds?: number[] | null;
      scopes?: string[];
      expiresInDays?: number | null;
    },
    actor: AuthUser,
    ipAddress?: string | null,
  ) {
    await this.ensureExternalApiKeysTable();
    const keyName = (input.keyName || '').trim();
    if (!keyName) {
      throw new BadRequestException('keyName is required');
    }

    const scopes = Array.isArray(input.scopes) && input.scopes.length > 0
      ? input.scopes.filter((s) => VALID_SCOPES.has(s))
      : ['leads:read', 'clients:read', 'recordings:read'];
    if (scopes.length === 0) {
      throw new BadRequestException('At least one valid scope is required');
    }

    const campaignIds = Array.isArray(input.campaignIds) && input.campaignIds.length > 0
      ? input.campaignIds.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0)
      : null;

    const rawKey = `dfb_ext_${crypto.randomBytes(24).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = this.hashKey(rawKey);
    const expiresAt =
      input.expiresInDays && Number(input.expiresInDays) > 0
        ? new Date(Date.now() + Number(input.expiresInDays) * 86_400_000)
        : null;

    const res = await this.execute(
      `INSERT INTO external_api_keys
       (key_name, key_prefix, key_hash, client_id, campaign_ids_json, scopes_json, created_by, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        keyName.slice(0, 120),
        keyPrefix,
        keyHash,
        input.clientId ? Number(input.clientId) : null,
        campaignIds ? JSON.stringify(campaignIds) : null,
        JSON.stringify(scopes),
        actor.id,
        expiresAt,
      ],
    );

    await this.writeAuditLog({
      entityType: 'external_api_key',
      entityId: res.insertId,
      action: 'create_external_api_key',
      remarks: `Created key ${keyPrefix}... scopes=${scopes.join(',')} clientId=${input.clientId ?? 'all'}`,
      userId: actor.id,
      moduleSource: 'm6e_external_api',
      ipAddress,
    });

    return {
      id: res.insertId,
      key_name: keyName,
      key_prefix: keyPrefix,
      api_key: rawKey,
      client_id: input.clientId ? Number(input.clientId) : null,
      campaign_ids: campaignIds,
      scopes,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
    };
  }

  async listApiKeys() {
    await this.ensureExternalApiKeysTable();
    return this.findMany<Record<string, unknown>>(
      `SELECT id, key_name, key_prefix, client_id, campaign_ids_json, scopes_json,
              created_by, expires_at, revoked_at, last_used_at, created_at
       FROM external_api_keys
       ORDER BY id DESC`,
    );
  }

  async revokeApiKey(id: number, actor: AuthUser, ipAddress?: string | null) {
    await this.ensureExternalApiKeysTable();
    const existing = await this.findOne<{ id: number; key_prefix: string }>(
      'SELECT id, key_prefix FROM external_api_keys WHERE id = ? LIMIT 1',
      [id],
    );
    if (!existing) {
      throw new NotFoundException(`External API key ${id} not found`);
    }
    await this.execute('UPDATE external_api_keys SET revoked_at = NOW() WHERE id = ?', [id]);
    await this.writeAuditLog({
      entityType: 'external_api_key',
      entityId: id,
      action: 'revoke_external_api_key',
      remarks: `Revoked key ${existing.key_prefix}...`,
      userId: actor.id,
      moduleSource: 'm6e_external_api',
      ipAddress,
    });
    return { id, revoked: true };
  }

  async authenticateExternalKey(
    rawToken: string | null | undefined,
    requiredScope: string,
  ): Promise<ExternalKeyContext> {
    await this.ensureExternalApiKeysTable();
    const token = (rawToken || '').trim();
    if (!token) {
      throw new UnauthorizedException('External API key is required');
    }
    const keyHash = this.hashKey(token);
    const row = await this.findOne<{
      id: number;
      key_name: string;
      client_id: number | null;
      campaign_ids_json: string | null;
      scopes_json: string;
      expires_at: Date | string | null;
      revoked_at: Date | string | null;
    }>(
      `SELECT id, key_name, client_id, campaign_ids_json, scopes_json, expires_at, revoked_at
       FROM external_api_keys
       WHERE key_hash = ?
       LIMIT 1`,
      [keyHash],
    );
    if (!row) {
      throw new UnauthorizedException('Invalid external API key');
    }
    if (row.revoked_at) {
      throw new UnauthorizedException('External API key has been revoked');
    }
    if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
      throw new UnauthorizedException('External API key has expired');
    }

    let scopes: string[] = [];
    try {
      const parsed = JSON.parse(row.scopes_json);
      if (Array.isArray(parsed)) scopes = parsed.map(String);
    } catch {
      scopes = [];
    }
    if (!scopes.includes(requiredScope)) {
      throw new ForbiddenException(`API key lacks required scope: ${requiredScope}`);
    }

    let campaignIds: number[] | null = null;
    if (row.campaign_ids_json) {
      try {
        const parsed = JSON.parse(row.campaign_ids_json);
        if (Array.isArray(parsed)) {
          campaignIds = parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0);
        }
      } catch {
        campaignIds = null;
      }
    }

    await this.execute('UPDATE external_api_keys SET last_used_at = NOW() WHERE id = ?', [
      row.id,
    ]);

    return {
      id: Number(row.id),
      keyName: row.key_name,
      clientId: row.client_id ? Number(row.client_id) : null,
      campaignIds,
      scopes,
    };
  }

  async processWebhookLeads(params: {
    providedSecret: string | null;
    body: unknown;
    idempotencyKey?: string | null;
    ipAddress?: string | null;
  }): Promise<WebhookLeadResult> {
    const configuredSecret = (process.env.WEBHOOK_SECRET_KEY || '').trim();
    if (!configuredSecret) {
      throw new ServiceUnavailableException(
        'Webhook endpoint is disabled: WEBHOOK_SECRET_KEY is not configured.',
      );
    }

    const candidate = (params.providedSecret || '').trim();
    if (!candidate || !this.safeEqual(candidate, configuredSecret)) {
      throw new UnauthorizedException('Invalid webhook secret.');
    }

    this.enforceWebhookRateLimit(params.ipAddress || 'unknown');

    const idemKey = (params.idempotencyKey || '').trim();
    if (idemKey) {
      const now = Date.now();
      const cached = this.idempotencyCache.get(idemKey);
      if (cached && cached.expiresAt > now) {
        return { ...cached.payload, idempotent_replay: true };
      }
    }

    let items: Array<Record<string, unknown>> = [];
    if (Array.isArray(params.body)) {
      items = params.body.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
    } else if (params.body && typeof params.body === 'object') {
      const obj = params.body as Record<string, unknown>;
      if (Array.isArray(obj.data)) {
        items = obj.data.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
      } else {
        items = [obj];
      }
    }

    if (items.length === 0) {
      throw new BadRequestException('Webhook payload must contain at least one lead object.');
    }
    if (items.length > 200) {
      throw new BadRequestException('Webhook batch exceeds maximum of 200 leads per request.');
    }

    const results: Array<{ lead_id: string; id: number; action: 'inserted' | 'updated' }> = [];
    const errors: Array<{ index: number; error: string }> = [];

    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      const leadRef = String(
        raw.lead_id ??
          raw.lead_reference_number ??
          raw.lead_code ??
          raw.reference ??
          raw.ref ??
          raw.id ??
          '',
      ).trim();

      if (!leadRef) {
        errors.push({ index: i, error: 'Missing lead identifier (lead_id / ref / id)' });
        continue;
      }

      const rawQa = raw.qa_status != null ? String(raw.qa_status).trim() : null;
      const qaStatus =
        rawQa === 'Approved'
          ? 'Qualified'
          : rawQa === 'Rejected'
            ? 'Disqualified'
            : rawQa || null;

      const campaignId =
        raw.campaign_id != null && Number(raw.campaign_id) > 0 ? Number(raw.campaign_id) : null;
      const firstName = raw.first_name != null ? String(raw.first_name).trim() : '';
      const lastName = raw.last_name != null ? String(raw.last_name).trim() : '';
      const email = raw.email != null ? String(raw.email).trim() : '';
      const companyName = raw.company_name != null ? String(raw.company_name).trim() : '';
      const jobTitle = raw.job_title != null ? String(raw.job_title).trim() : '';
      const phone = raw.phone != null ? String(raw.phone).trim() : '';
      const country = raw.country != null ? String(raw.country).trim() : '';
      const industry = raw.industry != null ? String(raw.industry).trim() : '';
      const clientDeliveryStatus =
        raw.client_delivery_status != null ? String(raw.client_delivery_status).trim() : '';
      const qaNotes = raw.qa_notes != null ? String(raw.qa_notes).trim() : null;

      try {
        const upserted = await withTransaction(async (conn) => {
          const [existingRows] = await conn.query<Array<{ id: number } & any>>(
            'SELECT id FROM leads WHERE lead_id = ? LIMIT 1',
            [leadRef],
          );
          const existed = existingRows.length > 0;

          const [execRes] = await conn.execute<any>(
            `INSERT INTO leads
             (lead_id, campaign_id, first_name, last_name, email, company_name, job_title, contact_phone, country, industry, qa_status, client_delivery_status, qa_comment)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(NULLIF(?, ''), 'Pending'), ?)
             ON DUPLICATE KEY UPDATE
               campaign_id = COALESCE(NULLIF(VALUES(campaign_id), 0), campaign_id),
               first_name = COALESCE(NULLIF(VALUES(first_name), ''), first_name),
               last_name = COALESCE(NULLIF(VALUES(last_name), ''), last_name),
               email = COALESCE(NULLIF(VALUES(email), ''), email),
               company_name = COALESCE(NULLIF(VALUES(company_name), ''), company_name),
               job_title = COALESCE(NULLIF(VALUES(job_title), ''), job_title),
               contact_phone = COALESCE(NULLIF(VALUES(contact_phone), ''), contact_phone),
               country = COALESCE(NULLIF(VALUES(country), ''), country),
               industry = COALESCE(NULLIF(VALUES(industry), ''), industry),
               qa_status = COALESCE(NULLIF(VALUES(qa_status), ''), qa_status),
               client_delivery_status = COALESCE(NULLIF(?, ''), client_delivery_status),
               qa_comment = COALESCE(NULLIF(VALUES(qa_comment), ''), qa_comment)`,
            [
              leadRef,
              campaignId,
              firstName,
              lastName,
              email,
              companyName,
              jobTitle,
              phone,
              country,
              industry,
              qaStatus,
              clientDeliveryStatus,
              qaNotes,
              clientDeliveryStatus,
            ],
          );

          const [idRows] = await conn.query<Array<{ id: number; campaign_id: number | null } & any>>(
            'SELECT id, campaign_id FROM leads WHERE lead_id = ? LIMIT 1',
            [leadRef],
          );
          const dbLeadId = Number(idRows[0]?.id || execRes.insertId);
          const resolvedCampId = Number(idRows[0]?.campaign_id || campaignId || 0);

          if (resolvedCampId > 0) {
            const tableName = await this.dynamicTableService.resolveTableName(resolvedCampId);
            if (tableName) {
              const [tblRows] = await conn.query<Array<{ cnt: number } & any>>(
                `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
                [tableName],
              );
              if (Number(tblRows[0]?.cnt ?? 0) > 0) {
                await conn.execute(
                  `INSERT INTO \`${tableName}\`
                   (id, campaign_id, lead_code, first_name, last_name, email, company_name, job_title, phone, country, industry, qa_status, client_delivery_status, lead_comment)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(NULLIF(?, ''), 'Pending'), ?)
                   ON DUPLICATE KEY UPDATE
                     first_name = COALESCE(NULLIF(VALUES(first_name), ''), first_name),
                     last_name = COALESCE(NULLIF(VALUES(last_name), ''), last_name),
                     email = COALESCE(NULLIF(VALUES(email), ''), email),
                     company_name = COALESCE(NULLIF(VALUES(company_name), ''), company_name),
                     job_title = COALESCE(NULLIF(VALUES(job_title), ''), job_title),
                     phone = COALESCE(NULLIF(VALUES(phone), ''), phone),
                     country = COALESCE(NULLIF(VALUES(country), ''), country),
                     industry = COALESCE(NULLIF(VALUES(industry), ''), industry),
                     qa_status = COALESCE(NULLIF(VALUES(qa_status), ''), qa_status),
                     client_delivery_status = COALESCE(NULLIF(?, ''), client_delivery_status),
                     lead_comment = COALESCE(NULLIF(VALUES(lead_comment), ''), lead_comment)`,
                  [
                    dbLeadId,
                    resolvedCampId,
                    leadRef,
                    firstName,
                    lastName,
                    email,
                    companyName,
                    jobTitle,
                    phone,
                    country,
                    industry,
                    qaStatus,
                    clientDeliveryStatus,
                    qaNotes,
                    clientDeliveryStatus,
                  ],
                );
              }
            }
          }

          await conn.execute(
            `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json)
             VALUES (?, NULL, 'webhook_upsert', ?)`,
            [
              dbLeadId,
              JSON.stringify({
                lead_ref: leadRef,
                mode: existed ? 'updated' : 'inserted',
              }),
            ],
          );

          return {
            lead_id: leadRef,
            id: dbLeadId,
            action: (existed ? 'updated' : 'inserted') as 'inserted' | 'updated',
          };
        });

        results.push(upserted);
      } catch (err) {
        errors.push({
          index: i,
          error: err instanceof Error ? err.message : 'Failed to process webhook lead',
        });
      }
    }

    await this.writeAuditLog({
      entityType: 'webhook_leads',
      entityId: results[0]?.id ?? 0,
      action: 'webhook_lead_upsert',
      remarks: `processed=${results.length} errors=${errors.length}`,
      userId: null,
      moduleSource: 'm6e_webhook',
      ipAddress: params.ipAddress,
    });

    const response: WebhookLeadResult = {
      status: 'success',
      processed_count: results.length,
      leads: results,
      errors,
    };

    if (idemKey) {
      this.idempotencyCache.set(idemKey, {
        expiresAt: Date.now() + 15 * 60_000,
        payload: response,
      });
    }

    return response;
  }

  async getExternalLeads(
    key: ExternalKeyContext,
    filters: {
      client_code?: string;
      client_id?: number;
      lead_id?: string;
      campaign_id?: number;
      qa_status?: string;
      client_delivery_status?: string;
      date_from?: string;
      date_to?: string;
      days?: number;
      search?: string;
      page?: number;
      limit?: number;
    },
    ipAddress?: string | null,
  ) {
    const where: string[] = ['1 = 1'];
    const params: unknown[] = [];

    if (key.clientId) {
      if (filters.client_id && Number(filters.client_id) !== key.clientId) {
        throw new ForbiddenException('API key is not authorized for the requested client_id');
      }
      if (filters.client_code) {
        const reqClient = await this.findOne<{ id: number }>(
          'SELECT id FROM clients WHERE client_code = ? LIMIT 1',
          [filters.client_code.trim()],
        );
        if (!reqClient || Number(reqClient.id) !== key.clientId) {
          throw new ForbiddenException('API key is not authorized for the requested client_code');
        }
      }
      where.push('cd.client_id = ?');
      params.push(key.clientId);
    } else {
      if (filters.client_id) {
        where.push('cd.client_id = ?');
        params.push(Number(filters.client_id));
      }
      if (filters.client_code) {
        where.push('cl.client_code = ?');
        params.push(filters.client_code.trim());
      }
    }

    if (key.campaignIds && key.campaignIds.length > 0) {
      if (filters.campaign_id && !key.campaignIds.includes(Number(filters.campaign_id))) {
        throw new ForbiddenException('API key is not authorized for the requested campaign_id');
      }
      where.push(`l.campaign_id IN (${key.campaignIds.map(() => '?').join(',')})`);
      params.push(...key.campaignIds);
    } else if (filters.campaign_id) {
      where.push('l.campaign_id = ?');
      params.push(Number(filters.campaign_id));
    }

    if (filters.lead_id) {
      where.push('(l.lead_id = ? OR l.id = ?)');
      params.push(filters.lead_id.trim(), Number(filters.lead_id) || 0);
    }
    if (filters.qa_status) {
      where.push('l.qa_status = ?');
      params.push(filters.qa_status.trim());
    }
    if (filters.client_delivery_status) {
      where.push('l.client_delivery_status = ?');
      params.push(filters.client_delivery_status.trim());
    }
    if (filters.date_from) {
      where.push('DATE(l.created_at) >= ?');
      params.push(filters.date_from.trim());
    }
    if (filters.date_to) {
      where.push('DATE(l.created_at) <= ?');
      params.push(filters.date_to.trim());
    }
    if (filters.days && Number(filters.days) > 0) {
      where.push('l.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)');
      params.push(Math.min(365, Number(filters.days)));
    }
    if (filters.search) {
      const like = `%${filters.search.trim()}%`;
      where.push('(l.lead_id LIKE ? OR l.email LIKE ? OR l.company_name LIKE ?)');
      params.push(like, like, like);
    }

    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(1000, Math.max(1, Number(filters.limit || 50)));
    const offset = (page - 1) * limit;

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${where.join(' AND ')}`,
      params,
    );

    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT l.id, l.lead_id, l.campaign_id, c.name AS campaign_name, cd.code AS campaign_code,
              cd.client_id, cl.client_code, l.first_name, l.last_name, l.email, l.company_name,
              l.job_title, l.contact_phone AS phone, l.country, l.industry, l.qa_status, l.client_delivery_status,
              l.created_at, l.updated_at
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${where.join(' AND ')}
       ORDER BY l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    await this.writeAuditLog({
      entityType: 'external_api_leads',
      entityId: key.id,
      action: 'external_get_leads',
      remarks: `key=${key.keyName} returned=${rows.length}`,
      userId: null,
      moduleSource: 'm6e_external_api',
      ipAddress,
    });

    return {
      total: Number(countRow?.total ?? 0),
      page,
      limit,
      items: rows,
    };
  }

  async getExternalLeadByRef(key: ExternalKeyContext, ref: string, ipAddress?: string | null) {
    const cleanRef = ref.trim();
    const lead = await this.findOne<Record<string, unknown> & { client_id: number | null; campaign_id: number | null; id: number }>(
      `SELECT l.*, c.name AS campaign_name, cd.code AS campaign_code, cd.client_id, cl.client_code
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE l.lead_id = ? OR l.id = ?
       LIMIT 1`,
      [cleanRef, Number(cleanRef) || 0],
    );
    if (!lead) {
      throw new NotFoundException(`Lead ${cleanRef} not found`);
    }
    if (key.clientId && Number(lead.client_id || 0) !== key.clientId) {
      throw new ForbiddenException('API key is not authorized for this lead');
    }
    if (key.campaignIds && key.campaignIds.length > 0 && !key.campaignIds.includes(Number(lead.campaign_id || 0))) {
      throw new ForbiddenException('API key is not authorized for this lead campaign');
    }

    await this.writeAuditLog({
      entityType: 'external_api_lead',
      entityId: Number(lead.id),
      action: 'external_get_lead',
      remarks: `key=${key.keyName} ref=${cleanRef}`,
      userId: null,
      moduleSource: 'm6e_external_api',
      ipAddress,
    });

    return lead;
  }

  async getExternalClients(
    key: ExternalKeyContext,
    filters: { client_code?: string; client_id?: number; search?: string; page?: number; limit?: number },
  ) {
    const where: string[] = ['1 = 1'];
    const params: unknown[] = [];

    if (key.clientId) {
      if (filters.client_id && Number(filters.client_id) !== key.clientId) {
        throw new ForbiddenException('API key is not authorized for the requested client_id');
      }
      where.push('id = ?');
      params.push(key.clientId);
    } else if (filters.client_id) {
      where.push('id = ?');
      params.push(Number(filters.client_id));
    }

    if (filters.client_code) {
      where.push('client_code = ?');
      params.push(filters.client_code.trim());
    }
    if (filters.search) {
      const like = `%${filters.search.trim()}%`;
      where.push('(name LIKE ? OR client_code LIKE ?)');
      params.push(like, like);
    }

    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(200, Math.max(1, Number(filters.limit || 50)));
    const offset = (page - 1) * limit;

    const items = await this.findMany<Record<string, unknown>>(
      `SELECT id, client_code, name, website_domain, industry, country, created_at
       FROM clients
       WHERE ${where.join(' AND ')}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
    return { page, limit, items };
  }

  async getExternalClientCampaigns(key: ExternalKeyContext, clientCode: string) {
    const client = await this.findOne<{ id: number; client_code: string; name: string }>(
      'SELECT id, client_code, name FROM clients WHERE client_code = ? LIMIT 1',
      [clientCode.trim()],
    );
    if (!client) {
      throw new NotFoundException(`Client ${clientCode} not found`);
    }
    if (key.clientId && Number(client.id) !== key.clientId) {
      throw new ForbiddenException('API key is not authorized for this client');
    }

    const where = ['cd.client_id = ?'];
    const params: unknown[] = [client.id];
    if (key.campaignIds && key.campaignIds.length > 0) {
      where.push(`c.id IN (${key.campaignIds.map(() => '?').join(',')})`);
      params.push(...key.campaignIds);
    }

    const campaigns = await this.findMany<Record<string, unknown>>(
      `SELECT c.id, c.name, c.active, cd.code AS campaign_code, cd.target_leads, cd.start_date, cd.end_date
       FROM campaigns c
       INNER JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE ${where.join(' AND ')}
       ORDER BY c.id DESC`,
      params,
    );

    return { client, campaigns };
  }

  async getExternalRecording(key: ExternalKeyContext, fileId: number, ipAddress?: string | null) {
    const fileRow = await this.findOne<{
      id: number;
      lead_id: number;
      file_path: string;
      original_name: string | null;
      mime_type: string | null;
      campaign_id: number | null;
      client_id: number | null;
    }>(
      `SELECT lf.id, lf.lead_id, lf.file_path, lf.original_name, lf.mime_type,
              l.campaign_id, cd.client_id
       FROM lead_files lf
       INNER JOIN leads l ON l.id = lf.lead_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE lf.id = ?
       LIMIT 1`,
      [fileId],
    );
    if (!fileRow) {
      throw new NotFoundException(`Recording file ${fileId} not found`);
    }
    if (key.clientId && Number(fileRow.client_id || 0) !== key.clientId) {
      throw new ForbiddenException('API key is not authorized for this recording');
    }
    if (
      key.campaignIds &&
      key.campaignIds.length > 0 &&
      !key.campaignIds.includes(Number(fileRow.campaign_id || 0))
    ) {
      throw new ForbiddenException('API key is not authorized for this recording campaign');
    }

    const resolved = await this.leadStorageService.resolveDownload(fileRow.file_path);

    await this.writeAuditLog({
      entityType: 'external_api_recording',
      entityId: fileId,
      action: 'external_get_recording',
      remarks: `key=${key.keyName} lead_id=${fileRow.lead_id}`,
      userId: null,
      moduleSource: 'm6e_external_api',
      ipAddress,
    });

    return {
      absolutePath: resolved.absolutePath,
      filename: fileRow.original_name || resolved.filename || `recording_${fileId}.mp3`,
      mimeType: fileRow.mime_type || resolved.mimeType || 'application/octet-stream',
    };
  }
}
