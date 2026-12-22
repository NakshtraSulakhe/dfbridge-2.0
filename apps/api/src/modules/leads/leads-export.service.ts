import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository } from '@dfbridge/database';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { QueuesService } from '../../queues/queues.service';
import { normalizeFieldKey } from '../forms/dynamic-table.service';

export interface LeadExportRequestDto {
  campaignId?: number;
  agentId?: number;
  clientCode?: string;
  dateFrom?: string;
  dateTo?: string;
  qaStatus?: string;
  clientDeliveryStatus?: string;
  formDone?: string;
  search?: string;
  columns?: string[];
  mode?: 'full' | 'qa';
  async?: boolean;
}

export interface ExportJobMetadata {
  jobId: string;
  userId: number;
  role: string;
  filename: string;
  status: 'pending' | 'completed' | 'failed';
  rowCount: number;
  createdAt: string;
  expiresAt: string;
  error?: string;
}

export const EXPORT_CHUNK_SIZE = 2000;
export const EXPORT_ASYNC_THRESHOLD = 2000;

export const OPS_MANAGER_ALLOWED_COLUMNS = [
  'campaign_name',
  'created_at',
  'email',
  'created_by_user',
  'qa_status',
] as const;

// Exact 40 legacy base columns and labels from modules/leads/export.php:83-124
export const LEGACY_EXPORT_COLUMNS: Array<{ key: string; label: string }> = [
  { key: 'lead_id', label: 'Lead ID' },
  { key: 'campaign_name', label: 'Campaign' },
  { key: 'campaign_code', label: 'Campaign Code' },
  { key: 'campaign_status', label: 'Campaign Status' },
  { key: 'campaign_type', label: 'Campaign Type' },
  { key: 'campaign_start_date', label: 'Campaign Start Date' },
  { key: 'campaign_end_date', label: 'Campaign End Date' },
  { key: 'client_code', label: 'Client Code' },
  { key: 'first_name', label: 'First Name' },
  { key: 'last_name', label: 'Last Name' },
  { key: 'job_title', label: 'Job Title' },
  { key: 'email', label: 'Email' },
  { key: 'contact_phone', label: 'Phone Number' },
  { key: 'linkedin_link', label: 'LinkedIn URL' },
  { key: 'company_name', label: 'Company Name' },
  { key: 'company_website', label: 'Company Website' },
  { key: 'company_domain', label: 'Company Domain' },
  { key: 'company_linkedin', label: 'Company LinkedIn URL' },
  { key: 'industry', label: 'Industry' },
  { key: 'company_size', label: 'Employee Size' },
  { key: 'country', label: 'Country' },
  { key: 'software_implementation_timeline', label: 'Implementation Timeline' },
  { key: 'lead_source', label: 'Lead Source' },
  { key: 'lead_comment', label: 'Lead Notes' },
  { key: 'agent_name', label: 'Assigned Agent' },
  { key: 'created_by_user', label: 'Lead Created By User' },
  { key: 'email_status', label: 'Email Status' },
  { key: 'email_status_comment', label: 'Email Status Notes' },
  { key: 'email_status_updated_at', label: 'Email Status Updated At' },
  { key: 'client_delivery_status', label: 'Delivery Status' },
  { key: 'qa_status', label: 'QA Status' },
  { key: 'qa_updated_at', label: 'QA Updated At' },
  { key: 'qa_reviewed_by_name', label: 'QA Reviewed By' },
  { key: 'qa_comment', label: 'QA Notes' },
  { key: 'qa_client_comment', label: 'Client Feedback' },
  { key: 'form_done', label: 'Form Completion Status' },
  { key: 'form_filled_time', label: 'Form Filled At' },
  { key: 'form_submitted_at', label: 'Form Submitted At' },
  { key: 'created_at', label: 'Lead Created At' },
  { key: 'updated_at', label: 'Last Updated At' },
];

const BASE_COLUMN_EXCLUDE_NORMS = new Set(
  [
    'first_name',
    'last_name',
    'job_title',
    'email',
    'contact_phone',
    'phone',
    'linkedin_link',
    'linkedin',
    'prospect_linkedin_link',
    'company_name',
    'company_website',
    'company_domain',
    'company_linkedin',
    'industry',
    'company_size',
    'employee_size',
    'country',
    'software_implementation_timeline',
    'lead_source',
    'lead_comment',
    'agent_name',
    'qa_status',
    'qa_comment',
    'qa_client_comment',
    'client_delivery_status',
    'form_done',
    'form_filled_time',
    'created_at',
    'updated_at',
    'created_by',
    'created_by_user',
  ].map((s) => s.replace(/[_-\s]/g, '').toLowerCase()),
);

const FORCE_TEXT_COLUMNS = new Set([
  'company_size',
  'employee_size',
  'employee_sizes',
  'company_size_range',
  'headcount',
  'employees',
  'employee_size_bracket',
]);

const PRIVILEGED_EXPORT_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'sales_director',
  'sales_manager',
  'sdr',
  'qa',
  'qa_agent',
  'qa_manager',
  'qa_director',
]);

function escapeCsvCell(val: string): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function formatExportCell(raw: unknown, forceExcelText: boolean): string {
  let v = '';
  if (Array.isArray(raw)) {
    v = raw
      .map((x) => String(x ?? '').trim())
      .filter(Boolean)
      .join(', ');
  } else if (raw !== null && raw !== undefined) {
    v = String(raw);
  }
  if (forceExcelText && v !== '') {
    // Legacy export.php:481-483 Excel text-forcing for employee-size ranges (e.g. ="1-10")
    return `="${v.replace(/"/g, '""')}"`;
  }
  if (v !== '' && ['=', '+', '-', '@', '\t', '\r'].includes(v[0])) {
    return `'${v}`;
  }
  return v;
}

function humanizeExportLabel(key: string): string {
  const found = LEGACY_EXPORT_COLUMNS.find((c) => c.key === key);
  if (found) return found.label;
  let label = key.trim().replace(/[^a-zA-Z0-9]+/g, ' ');
  label = label
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
  label = ` ${label} `
    .replace(/ Qa /g, ' QA ')
    .replace(/ Ip /g, ' IP ')
    .replace(/ Id /g, ' ID ')
    .replace(/ Url /g, ' URL ')
    .trim();
  return label;
}

@Injectable()
export class LeadsExportService extends BaseRepository {
  private readonly exportRoot: string;

  constructor(@Optional() private readonly queuesService?: QueuesService) {
    super();
    this.exportRoot = path.resolve(
      process.env.EXPORT_ROOT || path.resolve(process.cwd(), 'storage', 'exports'),
    );
  }

  private async getVisibleCampaignIds(user: AuthUser): Promise<number[] | null> {
    if (PRIVILEGED_EXPORT_ROLES.has(user.role)) return null;
    const rows = await this.findMany<{ campaign_id: number }>(
      `SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?
       UNION
       SELECT tc.campaign_id FROM team_campaigns tc
       INNER JOIN team_members tm ON tm.team_id = tc.team_id
       WHERE tm.user_id = ?`,
      [user.id, user.id],
    ).catch(() => [] as Array<{ campaign_id: number }>);
    return rows.map((r) => Number(r.campaign_id));
  }

  async getExportOptions(user: AuthUser) {
    const isPriv = PRIVILEGED_EXPORT_ROLES.has(user.role);
    const isOpsManager = user.role === 'operations_manager';
    const visibleIds = await this.getVisibleCampaignIds(user);

    let campaigns: Array<{ id: number; name: string; code: string | null; status: string }> = [];
    if (visibleIds === null) {
      campaigns = await this.findMany(
        `SELECT c.id, c.name, cd.code, COALESCE(cd.status, 'Draft') AS status
         FROM campaigns c
         INNER JOIN campaign_details cd ON cd.campaign_id = c.id
         WHERE c.active = 1
         ORDER BY cd.created_at DESC, c.name ASC`,
      );
    } else if (visibleIds.length > 0) {
      campaigns = await this.findMany(
        `SELECT c.id, c.name, cd.code, COALESCE(cd.status, 'Draft') AS status
         FROM campaigns c
         INNER JOIN campaign_details cd ON cd.campaign_id = c.id
         WHERE c.active = 1 AND c.id IN (${visibleIds.map(() => '?').join(',')})
         ORDER BY cd.created_at DESC, c.name ASC`,
        visibleIds,
      );
    }

    const agents = isPriv
      ? await this.findMany<{ id: number; full_name: string }>(
          "SELECT id, full_name FROM users WHERE is_active = 1 AND role IN ('agent', 'operations_agent') ORDER BY full_name ASC",
        ).catch(() => [] as Array<{ id: number; full_name: string }>)
      : [];

    const availableColumns = isOpsManager
      ? OPS_MANAGER_ALLOWED_COLUMNS.map((key) => ({
          key,
          label: humanizeExportLabel(key),
        }))
      : LEGACY_EXPORT_COLUMNS;

    return {
      is_operations_manager: isOpsManager,
      can_see_all_campaigns: isPriv,
      campaigns,
      agents,
      available_columns: availableColumns,
      qa_statuses: [
        'Pending',
        'TBD',
        'In Progress',
        'Qualified',
        'Disqualified',
        'Rework Needed',
        'Reopened',
        'Rectified',
        'Duplicate/Supp',
      ],
      delivery_statuses: ['Pending', 'Delivered', 'Accepted', 'Rejected'],
    };
  }

  private async logExportAudit(
    user: AuthUser,
    dto: LeadExportRequestDto,
    rowCount: number,
    status: string,
    ipAddress?: string | null,
  ) {
    await this.execute(
      `INSERT INTO dbms_audit_logs
       (entity_type, entity_id, action, field_name, new_value, remarks, user_id, module_source, ip_address, created_at)
       VALUES ('lead_export', ?, 'export_leads', 'csv_export', ?, ?, ?, 'm6e_lead_export', ?, UTC_TIMESTAMP())`,
      [
        dto.campaignId || 0,
        JSON.stringify({
          role: user.role,
          campaignId: dto.campaignId || null,
          qaStatus: dto.qaStatus || null,
          clientDeliveryStatus: dto.clientDeliveryStatus || null,
          rowCount,
          status,
        }),
        `Exported ${rowCount} lead(s) (${status})`,
        user.id,
        ipAddress || null,
      ],
    ).catch(() => undefined);
  }

  private buildWhereClause(
    user: AuthUser,
    visibleCampaignIds: number[] | null,
    dto: LeadExportRequestDto,
  ): { whereSql: string; params: unknown[] } {
    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    const campaignId = Number(dto.campaignId || 0);
    if (campaignId > 0) {
      if (visibleCampaignIds !== null && !visibleCampaignIds.includes(campaignId)) {
        throw new ForbiddenException('Not allowed to export this campaign');
      }
      where.push('l.campaign_id = ?');
      params.push(campaignId);
    } else if (visibleCampaignIds !== null) {
      if (visibleCampaignIds.length === 0) {
        throw new ForbiddenException('No campaigns assigned for export');
      }
      where.push(`l.campaign_id IN (${visibleCampaignIds.map(() => '?').join(',')})`);
      params.push(...visibleCampaignIds);
    }

    if (dto.agentId && Number(dto.agentId) > 0 && PRIVILEGED_EXPORT_ROLES.has(user.role)) {
      where.push('l.agent_id = ?');
      params.push(Number(dto.agentId));
    }

    if (dto.clientCode && dto.clientCode.trim()) {
      where.push("COALESCE(NULLIF(TRIM(cl.client_code), ''), NULLIF(TRIM(cd.client_code), '')) = ?");
      params.push(dto.clientCode.trim());
    }

    const createdExpr = 'COALESCE(l.created_at_utc, l.created_at)';
    if (dto.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dto.dateFrom.trim())) {
      where.push(`${createdExpr} >= ?`);
      params.push(`${dto.dateFrom.trim()} 00:00:00`);
    }
    if (dto.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dto.dateTo.trim())) {
      where.push(`${createdExpr} <= ?`);
      params.push(`${dto.dateTo.trim()} 23:59:59`);
    }

    if (dto.qaStatus && dto.qaStatus.trim()) {
      const qs = dto.qaStatus.trim();
      if (qs === 'Pending') {
        where.push("(l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status, '')) = '' OR l.qa_status = 'Pending')");
      } else {
        where.push('l.qa_status = ?');
        params.push(qs);
      }
    }

    if (dto.clientDeliveryStatus && dto.clientDeliveryStatus.trim()) {
      where.push('l.client_delivery_status = ?');
      params.push(dto.clientDeliveryStatus.trim());
    }

    if (dto.formDone && dto.formDone.trim()) {
      where.push('l.form_done = ?');
      params.push(dto.formDone.trim());
    }

    if (dto.search && dto.search.trim()) {
      const q = `%${dto.search.trim()}%`;
      where.push(
        '(l.lead_id LIKE ? OR CAST(l.id AS CHAR) LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company_name LIKE ?)',
      );
      params.push(q, q, q, q, q, q);
    }

    return { whereSql: where.join(' AND '), params };
  }

  private async generateCsvBuffer(
    user: AuthUser,
    dto: LeadExportRequestDto,
    whereSql: string,
    params: unknown[],
    totalMatching: number,
  ): Promise<{ buffer: Buffer; filename: string; columns: string[]; rowCount: number }> {
    const isOpsManager = user.role === 'operations_manager';
    const campaignId = Number(dto.campaignId || 0);

    // Resolve base columns (strictly enforce operations_manager 5-column rule!)
    const allowedKeys = LEGACY_EXPORT_COLUMNS.map((c) => c.key);
    let baseCols: string[];
    if (isOpsManager) {
      const requested = Array.isArray(dto.columns) && dto.columns.length > 0
        ? dto.columns
        : [...OPS_MANAGER_ALLOWED_COLUMNS];
      const filtered = requested.filter((c) =>
        (OPS_MANAGER_ALLOWED_COLUMNS as readonly string[]).includes(c),
      );
      baseCols = filtered.length > 0 ? filtered : [...OPS_MANAGER_ALLOWED_COLUMNS];
    } else {
      const requested = Array.isArray(dto.columns) && dto.columns.length > 0 ? dto.columns : allowedKeys;
      baseCols = requested.filter((c) => allowedKeys.includes(c));
      if (baseCols.length === 0) baseCols = allowedKeys;
    }

    // Dynamic form columns (excluded completely for operations_manager)
    const dynamicKeys: string[] = [];
    const schemaLabels = new Map<string, string>();

    if (!isOpsManager && campaignId > 0) {
      const formRow = await this.findOne<{ schema_json: string }>(
        `SELECT f.schema_json
         FROM campaign_forms cf
         INNER JOIN forms f ON f.id = cf.form_id
         WHERE cf.campaign_id = ?
         ORDER BY cf.assigned_at DESC, cf.form_id DESC LIMIT 1`,
        [campaignId],
      );
      if (formRow?.schema_json) {
        try {
          const parsed = JSON.parse(formRow.schema_json) as {
            fields?: Array<{ key?: string; label?: string }>;
          };
          for (const f of parsed.fields || []) {
            const k = (f.key || '').trim();
            if (!k) continue;
            const normNoSep = k.replace(/[_-\s]/g, '').toLowerCase();
            let excluded = false;
            for (const ex of BASE_COLUMN_EXCLUDE_NORMS) {
              if (normNoSep === ex || normNoSep.includes(ex)) {
                excluded = true;
                break;
              }
            }
            if (!excluded && !dynamicKeys.includes(k)) {
              dynamicKeys.push(k);
              schemaLabels.set(k, (f.label || '').trim());
            }
          }
        } catch {
          // ignore invalid JSON
        }
      }
    }

    const headers: string[] = [
      ...baseCols.map((c) => humanizeExportLabel(c)),
      ...dynamicKeys.map((k) => `Form - ${schemaLabels.get(k) || humanizeExportLabel(k)}`),
    ];

    const lines: string[] = [headers.map(escapeCsvCell).join(',')];

    // Chunked export (2,000 rows per chunk)
    const totalChunks = Math.max(1, Math.ceil(totalMatching / EXPORT_CHUNK_SIZE));
    let exportedCount = 0;

    for (let chunkIdx = 0; chunkIdx < totalChunks && totalMatching > 0; chunkIdx++) {
      const offset = chunkIdx * EXPORT_CHUNK_SIZE;

      if (isOpsManager) {
        // Strict SQL projection for operations_manager: ONLY the 5 permitted columns!
        const rows = await this.findMany<Record<string, unknown>>(
          `SELECT COALESCE(c.name, l.campaign_name) AS campaign_name,
                  COALESCE(l.created_at_utc, l.created_at) AS created_at,
                  l.email AS email,
                  cu.full_name AS created_by_user,
                  l.qa_status AS qa_status
           FROM leads l
           LEFT JOIN campaigns c ON c.id = l.campaign_id
           LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
           LEFT JOIN clients cl ON cl.id = cd.client_id
           LEFT JOIN users cu ON cu.id = l.created_by
           WHERE ${whereSql}
           ORDER BY COALESCE(l.created_at_utc, l.created_at) DESC, l.id DESC
           LIMIT ? OFFSET ?`,
          [...params, EXPORT_CHUNK_SIZE, offset],
        );

        for (const r of rows) {
          const outRow = baseCols.map((c) => formatExportCell(r[c], false));
          lines.push(outRow.map(escapeCsvCell).join(','));
          exportedCount++;
        }
      } else {
        const rows = await this.findMany<Record<string, unknown>>(
          `SELECT l.id AS lead_db_id, l.lead_id,
                  COALESCE(c.name, l.campaign_name) AS campaign_name,
                  cd.code AS campaign_code,
                  cd.status AS campaign_status,
                  cd.campaign_type,
                  cd.start_date AS campaign_start_date,
                  cd.end_date AS campaign_end_date,
                  COALESCE(NULLIF(TRIM(cl.client_code), ''), NULLIF(TRIM(cd.client_code), '')) AS client_code,
                  l.first_name, l.last_name, l.job_title, l.email, l.contact_phone,
                  l.linkedin_link, l.company_name, l.company_website, l.company_domain,
                  l.company_linkedin, l.industry, l.company_size, l.country,
                  l.software_implementation_timeline, l.lead_source, l.lead_comment,
                  COALESCE(u.full_name, l.agent_name) AS agent_name,
                  cu.full_name AS created_by_user,
                  l.email_status, l.email_status_comment, l.email_status_updated_at,
                  l.client_delivery_status, l.qa_status, l.qa_updated_at,
                  qu.full_name AS qa_reviewed_by_name,
                  l.qa_comment, l.qa_client_comment,
                  l.form_done, l.form_filled_time,
                  fs.submitted_at AS form_submitted_at,
                  fs.data_json AS submission_data_json,
                  COALESCE(l.created_at_utc, l.created_at) AS created_at,
                  COALESCE(l.updated_at_utc, l.updated_at) AS updated_at
           FROM leads l
           LEFT JOIN campaigns c ON c.id = l.campaign_id
           LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
           LEFT JOIN clients cl ON cl.id = cd.client_id
           LEFT JOIN users u ON u.id = l.agent_id
           LEFT JOIN users cu ON cu.id = l.created_by
           LEFT JOIN users qu ON qu.id = l.qa_reviewed_by
           LEFT JOIN (
             SELECT fs1.lead_id, fs1.campaign_id, fs1.submitted_at, fs1.data_json
             FROM form_submissions fs1
             INNER JOIN (
               SELECT lead_id, campaign_id, MAX(id) AS max_id
               FROM form_submissions
               GROUP BY lead_id, campaign_id
             ) fs2 ON fs2.max_id = fs1.id
           ) fs ON fs.lead_id = l.id AND fs.campaign_id = l.campaign_id
           WHERE ${whereSql}
           ORDER BY COALESCE(l.created_at_utc, l.created_at) DESC, l.id DESC
           LIMIT ? OFFSET ?`,
          [...params, EXPORT_CHUNK_SIZE, offset],
        );

        for (const r of rows) {
          let subData: Record<string, unknown> = {};
          if (typeof r.submission_data_json === 'string' && r.submission_data_json) {
            try {
              subData = JSON.parse(r.submission_data_json) as Record<string, unknown>;
            } catch {
              subData = {};
            }
          }
          const outRow = [
            ...baseCols.map((c) => formatExportCell(r[c], FORCE_TEXT_COLUMNS.has(c))),
            ...dynamicKeys.map((k) =>
              formatExportCell(subData[k], FORCE_TEXT_COLUMNS.has(normalizeFieldKey(k))),
            ),
          ];
          lines.push(outRow.map(escapeCsvCell).join(','));
          exportedCount++;
        }
      }
    }

    const prefix = dto.mode === 'qa' ? 'leads_qa_export' : 'leads_export';
    const campPart = campaignId > 0 ? `_campaign_${campaignId}` : '_all_campaigns';
    const datePart = new Date().toISOString().slice(0, 10);
    const filename = `${prefix}${campPart}_${datePart}.csv`;

    return {
      buffer: Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf-8'),
      filename,
      columns: baseCols,
      rowCount: exportedCount,
    };
  }

  async exportLeads(user: AuthUser, dto: LeadExportRequestDto, ipAddress?: string | null) {
    const visibleCampaignIds = await this.getVisibleCampaignIds(user);
    const { whereSql, params } = this.buildWhereClause(user, visibleCampaignIds, dto);

    const cntRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${whereSql}`,
      params,
    );
    const totalMatching = Number(cntRow?.total || 0);

    if (dto.async || totalMatching > EXPORT_ASYNC_THRESHOLD) {
      const jobId = `exp_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

      await fs.mkdir(this.exportRoot, { recursive: true });
      const { buffer, filename, rowCount } = await this.generateCsvBuffer(
        user,
        dto,
        whereSql,
        params,
        totalMatching,
      );

      await fs.writeFile(path.join(this.exportRoot, `${jobId}.csv`), buffer);
      const meta: ExportJobMetadata = {
        jobId,
        userId: user.id,
        role: user.role,
        filename,
        status: 'completed',
        rowCount,
        createdAt: now.toISOString(),
        expiresAt,
      };
      await fs.writeFile(path.join(this.exportRoot, `${jobId}.json`), JSON.stringify(meta));

      // Notify BullMQ exports queue (non-blocking if Redis offline)
      if (this.queuesService) {
        await this.queuesService
          .getQueue('exports')
          .add('lead-export-audit', { jobId, userId: user.id, rowCount }, { jobId })
          .catch(() => undefined);
      }

      await this.logExportAudit(user, dto, rowCount, 'async_completed', ipAddress);
      return {
        mode: 'async' as const,
        job_id: jobId,
        filename,
        row_count: rowCount,
        expires_at: expiresAt,
        download_url: `/api/v1/leads/export/jobs/${jobId}`,
      };
    }

    const { buffer, filename, rowCount, columns } = await this.generateCsvBuffer(
      user,
      dto,
      whereSql,
      params,
      totalMatching,
    );
    await this.logExportAudit(user, dto, rowCount, 'sync_completed', ipAddress);
    return {
      mode: 'sync' as const,
      buffer,
      filename,
      row_count: rowCount,
      columns,
    };
  }

  async downloadExportJob(jobId: string, user: AuthUser) {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(jobId)) {
      throw new BadRequestException('Invalid export job ID');
    }
    const metaPath = path.join(this.exportRoot, `${jobId}.json`);
    const csvPath = path.join(this.exportRoot, `${jobId}.csv`);

    let meta: ExportJobMetadata;
    try {
      meta = JSON.parse(await fs.readFile(metaPath, 'utf-8')) as ExportJobMetadata;
    } catch {
      throw new NotFoundException('Export job not found');
    }

    if (user.role !== 'admin' && meta.userId !== user.id) {
      throw new ForbiddenException('You are not authorized to download this export job');
    }

    if (new Date(meta.expiresAt).getTime() < Date.now()) {
      throw new BadRequestException('Export link has expired');
    }

    const buffer = await fs.readFile(csvPath).catch(() => {
      throw new NotFoundException('Export file no longer exists');
    });

    return { buffer, filename: meta.filename };
  }
}
