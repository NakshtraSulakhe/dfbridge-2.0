import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository, withTransaction } from '@dfbridge/database';
type TxConn = Parameters<Parameters<typeof withTransaction>[0]>[0];
import * as crypto from 'node:crypto';
import {
  DynamicTableService,
  assertSafeIdentifier,
  normalizeFieldKey,
} from '../forms/dynamic-table.service';
import { extractDomain } from '../sales/sales.constants';
import { evaluateDuplicateLimit } from './lead-duplicate-rules.util';
import { LeadStorageService, type UploadedFileLike } from './lead-storage.service';

export interface FormFieldSchema {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  visible?: boolean;
  placeholder?: string;
  help_text?: string;
  default_value?: string;
  options?: string[];
  duplicate_check?: boolean;
  accepted_duplicates?: number;
  conditional?: {
    field?: string;
    operator?: string;
    value?: string;
  };
}

export interface EntryCampaignSummary {
  id: number;
  name: string;
  code: string;
  status: string;
  client_id: number | null;
  form_id: number;
  form_name: string;
  table_name: string;
  require_recording: boolean;
}

export interface DuplicateMatchWarning {
  field_key: string;
  field_label: string;
  match_count: number;
  accepted_duplicates: number;
  blocked: boolean;
  reason: string;
}

export interface SuppressionWarning {
  suppressed: boolean;
  domain: string | null;
  matched_lead_code?: string | null;
  reason?: string;
}

const PRIVILEGED_ENTRY_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'sales_director',
  'sales_manager',
]);

const ALLOWED_ENTRY_STATUSES = new Set(['Active', 'Live']);

// Legacy alias map from modules/leads/agent.php cf[key] normalization
const FIELD_ALIAS_GROUPS: Record<string, string[]> = {
  first_name: ['first_name', 'fname', 'firstname', 'contact_first_name'],
  last_name: ['last_name', 'lname', 'lastname', 'contact_last_name'],
  job_title: ['job_title', 'title', 'designation', 'role'],
  email: ['email', 'work_email', 'contact_email', 'email_address'],
  phone: ['phone', 'contact_phone', 'telephone', 'mobile', 'phone_number'],
  linkedin_link: [
    'linkedin_link',
    'linkedin',
    'linkedin_profile',
    'prospect_linkedin',
    'linkedin_url',
  ],
  company_name: ['company_name', 'company', 'account_name', 'organization'],
  company_size: ['company_size', 'employee_size', 'employees', 'headcount'],
  industry: ['industry', 'sector'],
  country: ['country', 'geo', 'location_country'],
  company_website: ['company_website', 'website', 'website_url', 'url'],
  company_domain: ['company_domain', 'domain', 'website_domain'],
  company_linkedin: ['company_linkedin', 'company_linkedin_url'],
  lead_comment: ['lead_comment', 'comment', 'comments', 'notes', 'agent_notes'],
  software_implementation_timeline: [
    'software_implementation_timeline',
    'implementation_timeline',
    'timeline',
  ],
};

function canonicalCoreColumnForKey(normKey: string): string | null {
  for (const [core, aliases] of Object.entries(FIELD_ALIAS_GROUPS)) {
    if (aliases.includes(normKey)) {
      return core;
    }
  }
  return null;
}

export function dfNormalizeDuplicateValue(fieldKey: string, fieldType: string, raw: string): string {
  const trimmed = (raw || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const k = fieldKey.toLowerCase();
  const t = fieldType.toLowerCase();
  if (t === 'email' || k.includes('email')) {
    return trimmed.toLowerCase();
  }
  if (k.includes('domain') || k.includes('website') || t === 'url') {
    return (extractDomain(trimmed) || trimmed.toLowerCase()).trim();
  }
  if (t === 'phone' || t === 'tel' || k.includes('phone') || k.includes('mobile')) {
    return trimmed.replace(/\D+/g, '');
  }
  return trimmed.toLowerCase();
}

export function valueInAllowedOptions(value: string, options?: string[]): boolean {
  if (!options || options.length === 0) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const normalizedOptions = options.map((o) => String(o).trim().toLowerCase());
  return normalizedOptions.includes(trimmed.toLowerCase());
}

@Injectable()
export class LeadsEntryService extends BaseRepository {
  constructor(
    private readonly dynamicTableService: DynamicTableService,
    private readonly storageService: LeadStorageService,
  ) {
    super();
  }

  private async getAccessibleCampaignIds(user: AuthUser): Promise<number[] | null> {
    if (PRIVILEGED_ENTRY_ROLES.has(user.role)) {
      return null; // All Active/Live campaigns with forms
    }

    const ids = new Set<number>();

    const directRows = await this.findMany<{ campaign_id: number }>(
      'SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?',
      [user.id],
    );
    for (const r of directRows) ids.add(Number(r.campaign_id));

    const opsRows = await this.findMany<{ campaign_id: number }>(
      'SELECT campaign_id FROM operations_campaign_assignments WHERE user_id = ?',
      [user.id],
    );
    for (const r of opsRows) ids.add(Number(r.campaign_id));

    const teamRows = await this.findMany<{ campaign_id: number }>(
      `SELECT DISTINCT tc.campaign_id
       FROM team_campaigns tc
       INNER JOIN team_members tm ON tm.team_id = tc.team_id
       WHERE tm.user_id = ?`,
      [user.id],
    );
    for (const r of teamRows) ids.add(Number(r.campaign_id));

    if (user.role.startsWith('vendor')) {
      const vendorRows = await this.findMany<{ campaign_id: number }>(
        `SELECT vcm.campaign_id
         FROM vendor_campaign_map vcm
         INNER JOIN users u ON u.vendor_id = vcm.vendor_id
         WHERE u.id = ? AND vcm.status = 'Active'`,
        [user.id],
      ).catch(() => [] as Array<{ campaign_id: number }>);
      for (const r of vendorRows) ids.add(Number(r.campaign_id));
    }

    return Array.from(ids);
  }

  private async assertDynamicTableExists(tableName: string): Promise<boolean> {
    const row = await this.findOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
      [tableName],
    );
    return Number(row?.cnt || 0) > 0;
  }

  async listAuthorizedEntryCampaigns(user: AuthUser): Promise<EntryCampaignSummary[]> {
    const allowedIds = await this.getAccessibleCampaignIds(user);
    if (allowedIds !== null && allowedIds.length === 0) {
      return [];
    }

    let whereExtra = '';
    const params: unknown[] = [];
    if (allowedIds !== null) {
      whereExtra = ` AND c.id IN (${allowedIds.map(() => '?').join(',')})`;
      params.push(...allowedIds);
    }

    const rows = await this.findMany<{
      id: number;
      name: string;
      status: string;
      code: string | null;
      client_id: number | null;
      form_id: number;
      form_name: string;
      require_recording: number | null;
    }>(
      `SELECT c.id, c.name, COALESCE(cd.status, 'Draft') AS status, cd.code, cd.client_id,
              cf.form_id, f.name AS form_name
       FROM campaigns c
       INNER JOIN campaign_details cd ON cd.campaign_id = c.id
       INNER JOIN campaign_forms cf ON cf.campaign_id = c.id
       INNER JOIN forms f ON f.id = cf.form_id
       WHERE cd.status IN ('Active', 'Live')${whereExtra}
       ORDER BY c.name ASC, c.id DESC`,
      params,
    );

    const results: EntryCampaignSummary[] = [];
    const seen = new Set<number>();
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const tableName = await this.dynamicTableService.resolveTableName(row.id);
      if (!tableName) continue;
      const exists = await this.assertDynamicTableExists(tableName);
      if (!exists) continue;
      results.push({
        id: row.id,
        name: row.name,
        code: row.code || `CMP_${row.id}`,
        status: row.status,
        client_id: row.client_id ?? null,
        form_id: row.form_id,
        form_name: row.form_name,
        table_name: tableName,
        require_recording: false,
      });
    }
    return results;
  }

  private async resolveAuthorizedCampaignContext(
    campaignId: number,
    user: AuthUser,
  ): Promise<{
    campaign: EntryCampaignSummary;
    fields: FormFieldSchema[];
  }> {
    const campaignRow = await this.findOne<{
      id: number;
      name: string;
      status: string;
      code: string | null;
      client_id: number | null;
      require_recording: number | null;
    }>(
      `SELECT c.id, c.name, COALESCE(cd.status, 'Draft') AS status, cd.code, cd.client_id
       FROM campaigns c
       LEFT JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE c.id = ? LIMIT 1`,
      [campaignId],
    );

    if (!campaignRow) {
      throw new NotFoundException(`Campaign ${campaignId} not found`);
    }

    const allowedIds = await this.getAccessibleCampaignIds(user);
    if (allowedIds !== null && !allowedIds.includes(campaignId)) {
      throw new ForbiddenException('You are not assigned to this campaign');
    }

    if (!ALLOWED_ENTRY_STATUSES.has(campaignRow.status)) {
      throw new BadRequestException(
        `Campaign "${campaignRow.name}" is ${campaignRow.status} and cannot accept new leads`,
      );
    }

    const formRow = await this.findOne<{
      form_id: number;
      form_name: string;
      schema_json: string;
    }>(
      `SELECT cf.form_id, f.name AS form_name, f.schema_json
       FROM campaign_forms cf
       INNER JOIN forms f ON f.id = cf.form_id
       WHERE cf.campaign_id = ?
       ORDER BY cf.assigned_at DESC, cf.form_id DESC LIMIT 1`,
      [campaignId],
    );

    if (!formRow) {
      throw new BadRequestException('Campaign does not have an assigned lead form');
    }

    const tableName = await this.dynamicTableService.resolveTableName(campaignId);
    if (!tableName || !(await this.assertDynamicTableExists(tableName))) {
      throw new BadRequestException('Dynamic lead table is not provisioned for this campaign');
    }

    let parsedSchema: { fields?: FormFieldSchema[] } = {};
    try {
      parsedSchema = JSON.parse(formRow.schema_json || '{}');
    } catch {
      throw new BadRequestException('Assigned form schema is invalid JSON');
    }

    const fields = Array.isArray(parsedSchema.fields)
      ? parsedSchema.fields.map((f) => ({
          ...f,
          key: normalizeFieldKey(f.key || f.label || ''),
          label: f.label || f.key,
          type: (f.type || 'text').toLowerCase(),
          required: Boolean(f.required),
          visible: f.visible !== false,
          duplicate_check: Boolean(f.duplicate_check),
          accepted_duplicates:
            typeof f.accepted_duplicates === 'number' && !Number.isNaN(f.accepted_duplicates)
              ? f.accepted_duplicates
              : 0,
        }))
      : [];

    return {
      campaign: {
        id: campaignRow.id,
        name: campaignRow.name,
        code: campaignRow.code || `CMP_${campaignRow.id}`,
        status: campaignRow.status,
        client_id: campaignRow.client_id ?? null,
        form_id: formRow.form_id,
        form_name: formRow.form_name,
        table_name: tableName,
        require_recording: false,
      },
      fields,
    };
  }

  async getCampaignEntryForm(campaignId: number, user: AuthUser) {
    const ctx = await this.resolveAuthorizedCampaignContext(campaignId, user);
    return {
      campaign: ctx.campaign,
      fields: ctx.fields,
    };
  }

  private normalizeInputMap(
    rawValues: Record<string, unknown>,
    fields: FormFieldSchema[],
  ): {
    fieldValues: Record<string, string>;
    coreValues: Record<string, string>;
  } {
    const fieldValues: Record<string, string> = {};
    const coreValues: Record<string, string> = {};

    // First collect all raw inputs by normalized key
    const rawByNormKey = new Map<string, string>();
    for (const [k, v] of Object.entries(rawValues || {})) {
      if (v === undefined || v === null) continue;
      // Handle cf[key] syntax as well as direct keys
      const stripped = k.startsWith('cf[') && k.endsWith(']') ? k.slice(3, -1) : k;
      const nk = normalizeFieldKey(stripped);
      if (!nk) continue;
      const strVal = Array.isArray(v)
        ? v.map((item) => String(item).trim()).filter(Boolean).join(', ')
        : String(v).trim();
      rawByNormKey.set(nk, strVal);
    }

    // Resolve each schema field via direct key or legacy aliases
    for (const field of fields) {
      let val = rawByNormKey.get(field.key) ?? '';
      if (!val) {
        const core = canonicalCoreColumnForKey(field.key);
        if (core && FIELD_ALIAS_GROUPS[core]) {
          for (const alias of FIELD_ALIAS_GROUPS[core]) {
            const candidate = rawByNormKey.get(alias);
            if (candidate) {
              val = candidate;
              break;
            }
          }
        }
      }
      fieldValues[field.key] = val;
      const core = canonicalCoreColumnForKey(field.key);
      if (core && val && !coreValues[core]) {
        coreValues[core] = val;
      }
    }

    // Also populate coreValues from any direct/alias keys even if not explicitly in schema
    for (const [core, aliases] of Object.entries(FIELD_ALIAS_GROUPS)) {
      if (coreValues[core]) continue;
      for (const alias of aliases) {
        const candidate = rawByNormKey.get(alias);
        if (candidate) {
          coreValues[core] = candidate;
          break;
        }
      }
    }

    // Derive company_domain if missing from company_website or email
    if (!coreValues.company_domain) {
      const fromSite = coreValues.company_website ? extractDomain(coreValues.company_website) : null;
      if (fromSite) {
        coreValues.company_domain = fromSite;
      } else if (coreValues.email && coreValues.email.includes('@')) {
        const emailDomain = coreValues.email.split('@')[1]?.trim().toLowerCase();
        if (emailDomain) coreValues.company_domain = emailDomain;
      }
    } else {
      coreValues.company_domain =
        extractDomain(coreValues.company_domain) || coreValues.company_domain.toLowerCase();
    }

    return { fieldValues, coreValues };
  }

  private async runDuplicateAndSuppressionChecks(
    conn: TxConn | null,
    campaign: EntryCampaignSummary,
    fields: FormFieldSchema[],
    fieldValues: Record<string, string>,
    coreValues: Record<string, string>,
  ): Promise<{
    duplicates: DuplicateMatchWarning[];
    suppression: SuppressionWarning;
    hasBlocker: boolean;
  }> {
    const exec = async <T>(sql: string, params: unknown[]): Promise<T[]> => {
      return this.findMany<T>(sql, params, conn ?? undefined);
    };

    const safeTable = assertSafeIdentifier(campaign.table_name, 'table');
    const colRows = await exec<{ columnName: string }>(
      `SELECT COLUMN_NAME AS columnName FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
      [safeTable],
    );
    const dynamicCols = new Set(colRows.map((c) => c.columnName.toLowerCase()));

    const duplicates: DuplicateMatchWarning[] = [];

    for (const field of fields) {
      if (!field.duplicate_check || field.visible === false) continue;
      const rawVal = (fieldValues[field.key] || '').trim();
      if (!rawVal) continue;

      const normVal = dfNormalizeDuplicateValue(field.key, field.type, rawVal);
      if (!normVal) continue;

      let matchCount = 0;
      const coreCol = canonicalCoreColumnForKey(field.key);

      // Map core column to `leads` table column name
      const leadsColMap: Record<string, string> = {
        email: 'email',
        phone: 'contact_phone',
        linkedin_link: 'linkedin_link',
        company_name: 'company_name',
        company_domain: 'company_domain',
        company_website: 'company_website',
        first_name: 'first_name',
        last_name: 'last_name',
      };

      const leadsCol = coreCol ? leadsColMap[coreCol] : null;
      if (leadsCol) {
        const safeLeadsCol = assertSafeIdentifier(leadsCol, 'column');
        let sql = `SELECT COUNT(*) AS cnt FROM leads WHERE campaign_id = ? AND LOWER(TRIM(${safeLeadsCol})) = ?`;
        if (leadsCol === 'contact_phone') {
          sql = `SELECT COUNT(*) AS cnt FROM leads WHERE campaign_id = ? AND REGEXP_REPLACE(COALESCE(${safeLeadsCol}, ''), '[^0-9]', '') = ?`;
        }
        const rows = await exec<{ cnt: number }>(sql, [campaign.id, normVal]).catch(async () => {
          // Fallback if MySQL < 8 without REGEXP_REPLACE
          const fallbackRows = await exec<{ val: string }>(
            `SELECT ${safeLeadsCol} AS val FROM leads WHERE campaign_id = ? AND ${safeLeadsCol} IS NOT NULL`,
            [campaign.id],
          );
          const count = fallbackRows.filter(
            (r) => dfNormalizeDuplicateValue(field.key, field.type, r.val) === normVal,
          ).length;
          return [{ cnt: count }];
        });
        matchCount = Number(rows[0]?.cnt || 0);
      } else if (dynamicCols.has(field.key.toLowerCase())) {
        const safeDynCol = assertSafeIdentifier(field.key, 'column');
        const rows = await exec<{ val: string }>(
          `SELECT ${safeDynCol} AS val FROM \`${safeTable}\` WHERE campaign_id = ? AND ${safeDynCol} IS NOT NULL`,
          [campaign.id],
        );
        matchCount = rows.filter(
          (r) => dfNormalizeDuplicateValue(field.key, field.type, String(r.val || '')) === normVal,
        ).length;
      }

      const { effectiveLimit, blocked } = evaluateDuplicateLimit(
        matchCount,
        0,
        field.accepted_duplicates,
      );
      if (matchCount > 0) {
        duplicates.push({
          field_key: field.key,
          field_label: field.label,
          match_count: matchCount,
          accepted_duplicates: effectiveLimit,
          blocked,
          reason: blocked
            ? `${field.label} already exists ${matchCount} time(s) in this campaign (allowed count: ${effectiveLimit})`
            : `${field.label} has ${matchCount} prior match(es), within allowed count (${effectiveLimit})`,
        });
      }
    }

    // 90-day client Delivered domain suppression (findClientDomainSuppressionLead parity)
    let suppression: SuppressionWarning = {
      suppressed: false,
      domain: coreValues.company_domain || null,
    };

    if (campaign.client_id && coreValues.company_domain) {
      const supRows = await exec<{ id: number; lead_id: string; company_domain: string }>(
        `SELECT l.id, l.lead_id, l.company_domain
         FROM leads l
         INNER JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
         WHERE cd.client_id = ?
           AND l.client_delivery_status = 'Delivered'
           AND LOWER(TRIM(l.company_domain)) = ?
           AND COALESCE(l.updated_at_utc, l.created_at_utc) >= (UTC_TIMESTAMP() - INTERVAL 90 DAY)
         LIMIT 1`,
        [campaign.client_id, coreValues.company_domain.toLowerCase()],
      );
      if (supRows.length > 0) {
        suppression = {
          suppressed: true,
          domain: coreValues.company_domain.toLowerCase(),
          matched_lead_code: supRows[0].lead_id,
          reason: `Domain "${coreValues.company_domain}" was delivered to this client within the last 90 days`,
        };
      }
    }

    const hasBlocker = suppression.suppressed || duplicates.some((d) => d.blocked);
    return { duplicates, suppression, hasBlocker };
  }

  async checkDuplicates(
    campaignId: number,
    values: Record<string, unknown>,
    user: AuthUser,
  ) {
    const ctx = await this.resolveAuthorizedCampaignContext(campaignId, user);
    const { fieldValues, coreValues } = this.normalizeInputMap(values, ctx.fields);
    return this.runDuplicateAndSuppressionChecks(
      null,
      ctx.campaign,
      ctx.fields,
      fieldValues,
      coreValues,
    );
  }

  async submitLead(
    campaignId: number,
    rawValues: Record<string, unknown>,
    files: UploadedFileLike[],
    user: AuthUser,
    ipAddress: string | null,
  ) {
    const ctx = await this.resolveAuthorizedCampaignContext(campaignId, user);
    const { fieldValues, coreValues } = this.normalizeInputMap(rawValues, ctx.fields);

    // Map uploaded files by fieldname
    const fileMap = new Map<string, UploadedFileLike>();
    let recordingFile: UploadedFileLike | null = null;
    for (const file of files || []) {
      const fn = (file.fieldname || '').trim();
      if (fn === 'recording' || fn === 'call_recording') {
        recordingFile = file;
        continue;
      }
      const stripped = fn.startsWith('cf[') && fn.endsWith(']') ? fn.slice(3, -1) : fn;
      const nk = normalizeFieldKey(stripped.replace(/^file_/, ''));
      if (nk) fileMap.set(nk, file);
    }

    // Required first_name & last_name parity (agent.php)
    const firstName = (coreValues.first_name || '').trim();
    const lastName = (coreValues.last_name || '').trim();
    if (!firstName || !lastName) {
      throw new BadRequestException('First Name and Last Name are required');
    }

    // Validate schema fields: required, select options, file fields
    for (const field of ctx.fields) {
      if (field.visible === false) continue;

      if (field.type === 'file') {
        const uploaded = fileMap.get(field.key);
        if (field.required && !uploaded) {
          throw new BadRequestException(`${field.label} file is required`);
        }
        if (uploaded) {
          this.storageService.validateFieldFile(uploaded, field.label);
        }
        continue;
      }

      const val = (fieldValues[field.key] || '').trim();
      if (field.required && !val) {
        throw new BadRequestException(`${field.label} is required`);
      }
      if (
        val &&
        (field.type === 'select' || field.type === 'radio') &&
        !valueInAllowedOptions(val, field.options)
      ) {
        throw new BadRequestException(
          `Invalid option "${val}" selected for ${field.label}`,
        );
      }
    }

    if (ctx.campaign.require_recording && !recordingFile) {
      throw new BadRequestException('Call recording is required for this campaign');
    }
    if (recordingFile) {
      this.storageService.validateRecording(recordingFile);
    }

    // Generate Lead ID: LD<YYYYMMDD><6HEX>
    const now = new Date();
    const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
      now.getUTCDate(),
    ).padStart(2, '0')}`;
    const leadCode = `LD${datePart}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Persist files first (and compensate by deleting on any DB error/rejection)
    const savedPaths: string[] = [];
    let recordingRelPath: string | null = null;
    const savedFieldFiles: Array<{ fieldKey: string; relativePath: string }> = [];

    try {
      if (recordingFile) {
        const savedRec = await this.storageService.saveRecording(recordingFile);
        recordingRelPath = savedRec.relativePath;
        savedPaths.push(savedRec.relativePath);
      }

      for (const field of ctx.fields) {
        if (field.type !== 'file') continue;
        const uploaded = fileMap.get(field.key);
        if (!uploaded) continue;
        const saved = await this.storageService.saveFieldFile(
          leadCode,
          field.key,
          uploaded,
          field.label,
        );
        savedPaths.push(saved.relativePath);
        savedFieldFiles.push({ fieldKey: field.key, relativePath: saved.relativePath });
        fieldValues[field.key] = saved.relativePath;
      }

      const result = await withTransaction(async (conn) => {
        const lockName = `df_lead_dup_${ctx.campaign.id}`;
        await conn.query('SELECT GET_LOCK(?, 10)', [lockName]);
        try {
          // Concurrent-safe duplicate & 90-day suppression check
          const checks = await this.runDuplicateAndSuppressionChecks(
            conn,
            ctx.campaign,
            ctx.fields,
            fieldValues,
            coreValues,
          );
          if (checks.suppression.suppressed) {
            throw new ConflictException({
              message: checks.suppression.reason,
              code: 'CLIENT_DOMAIN_SUPPRESSED',
              suppression: checks.suppression,
              duplicates: checks.duplicates,
            });
          }
          const blockedDup = checks.duplicates.find((d) => d.blocked);
          if (blockedDup) {
            throw new ConflictException({
              message: blockedDup.reason,
              code: 'DUPLICATE_LIMIT_EXCEEDED',
              duplicates: checks.duplicates,
            });
          }

          // 1. Insert into leads
          const leadRes = await this.execute(
            `INSERT INTO leads (
              lead_id, campaign_id, campaign_name, agent_id, agent_name,
              first_name, last_name, job_title, email, linkedin_link,
              contact_phone, industry, company_name, company_size, country,
              recording_path, qa_status, form_done, ip_address,
              created_by, updated_by, created_at_utc, updated_at_utc,
              created_at_source, updated_at_source, timezone_migrated,
              lead_comment, client_id, lead_source, assigned_to_user,
              client_delivery_status, company_domain, company_website,
              company_linkedin, software_implementation_timeline
            ) VALUES (
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, 'Pending', 'Yes', ?,
              ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(),
              'agent_create_utc', 'agent_create_utc', 1,
              ?, ?, ?, ?,
              'Pending', ?, ?,
              ?, ?
            )`,
            [
              leadCode,
              ctx.campaign.id,
              ctx.campaign.name,
              user.id,
              user.fullName || user.username,
              firstName,
              lastName,
              coreValues.job_title || null,
              coreValues.email || null,
              coreValues.linkedin_link || null,
              coreValues.phone || null,
              coreValues.industry || null,
              coreValues.company_name || null,
              coreValues.company_size || null,
              coreValues.country || null,
              recordingRelPath,
              ipAddress || null,
              user.id,
              user.id,
              coreValues.lead_comment || null,
              ctx.campaign.client_id,
              user.role.startsWith('vendor') ? 'Vendor' : 'Agent',
              user.id,
              coreValues.company_domain || null,
              coreValues.company_website || null,
              coreValues.company_linkedin || null,
              coreValues.software_implementation_timeline || null,
            ],
            conn,
          );
          const numericLeadId = leadRes.insertId;

          // 2. Insert into form_submissions
          await conn.query(
            `INSERT INTO form_submissions (form_id, campaign_id, lead_id, submitted_by, submitted_at, data_json)
             VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?)`,
            [
              ctx.campaign.form_id,
              ctx.campaign.id,
              numericLeadId,
              user.id,
              JSON.stringify(fieldValues),
            ],
          );

          // 3. Upsert into dynamic leads_<campaign_code>
          const safeTable = assertSafeIdentifier(ctx.campaign.table_name, 'table');
          const [dynColsRows] = await conn.query(
            `SELECT COLUMN_NAME AS col FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
            [safeTable],
          );
          const existingCols = new Set(
            (dynColsRows as Array<{ col: string }>).map((r) => r.col.toLowerCase()),
          );

          const dynRecord: Record<string, unknown> = {
            id: numericLeadId,
            campaign_id: ctx.campaign.id,
            campaign_code: ctx.campaign.code,
            client_id: ctx.campaign.client_id,
            lead_code: leadCode,
            created_by: user.id,
            updated_by: user.id,
            qa_status: 'Pending',
            client_delivery_status: 'Pending',
            lead_status: 'Pending',
            ip_address: ipAddress || null,
            recording_file_path: recordingRelPath,
            lead_source: user.role.startsWith('vendor') ? 'Vendor' : 'Agent',
            assigned_to_user: user.id,
            agent_id: user.id,
            agent_name: user.fullName || user.username,
            first_name: firstName,
            last_name: lastName,
            job_title: coreValues.job_title || null,
            email: coreValues.email || null,
            phone: coreValues.phone || null,
            linkedin_profile: coreValues.linkedin_link || null,
            company_name: coreValues.company_name || null,
            company_website: coreValues.company_website || null,
            industry: coreValues.industry || null,
            employee_size: coreValues.company_size || null,
            country: coreValues.country || null,
            company_linkedin: coreValues.company_linkedin || null,
            lead_comment: coreValues.lead_comment || null,
            software_implementation_timeline: coreValues.software_implementation_timeline || null,
          };

          for (const [k, v] of Object.entries(fieldValues)) {
            if (existingCols.has(k.toLowerCase()) && !(k in dynRecord)) {
              dynRecord[k] = v || null;
            }
          }

          const insertCols: string[] = [];
          const insertVals: unknown[] = [];
          for (const [col, val] of Object.entries(dynRecord)) {
            if (existingCols.has(col.toLowerCase())) {
              insertCols.push(assertSafeIdentifier(col, 'column'));
              insertVals.push(val);
            }
          }

          if (existingCols.has('created_at')) {
            insertCols.push('created_at');
            insertVals.push(now);
          }
          if (existingCols.has('updated_at')) {
            insertCols.push('updated_at');
            insertVals.push(now);
          }

          if (insertCols.length > 0) {
            const colSql = insertCols.map((c) => `\`${c}\``).join(', ');
            const placeholders = insertCols.map(() => '?').join(', ');
            await conn.query(
              `INSERT INTO \`${safeTable}\` (${colSql}) VALUES (${placeholders})`,
              insertVals,
            );
          }

          // 4. Insert into lead_activity
          await conn.query(
            `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
             VALUES (?, ?, 'lead_created', ?, UTC_TIMESTAMP())`,
            [
              numericLeadId,
              user.id,
              JSON.stringify({
                lead_code: leadCode,
                campaign_id: ctx.campaign.id,
                campaign_code: ctx.campaign.code,
                source: 'agent_entry_v2',
              }),
            ],
          );

          // 5. Insert into lead_files
          const fileRecords: Array<{ id: number; field_id: string }> = [];
          if (recordingRelPath) {
            const fRes = await this.execute(
              `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
               VALUES (?, 'call_recording', ?, UTC_TIMESTAMP())`,
              [numericLeadId, recordingRelPath],
              conn,
            );
            fileRecords.push({ id: fRes.insertId, field_id: 'call_recording' });
          }

          for (const ff of savedFieldFiles) {
            const fRes = await this.execute(
              `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
               VALUES (?, ?, ?, UTC_TIMESTAMP())`,
              [numericLeadId, ff.fieldKey, ff.relativePath],
              conn,
            );
            fileRecords.push({ id: fRes.insertId, field_id: ff.fieldKey });
          }

          return {
            id: numericLeadId,
            lead_id: leadCode,
            campaign_id: ctx.campaign.id,
            campaign_name: ctx.campaign.name,
            campaign_code: ctx.campaign.code,
            table_name: ctx.campaign.table_name,
            files: fileRecords,
            warnings: checks.duplicates.filter((d) => !d.blocked),
          };
        } finally {
          await conn.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => undefined);
        }
      });

      return result;
    } catch (err) {
      await this.storageService.deleteFiles(savedPaths);
      throw err;
    }
  }

  async getAuthorizedLeadFile(fileId: number, user: AuthUser) {
    const row = await this.findOne<{
      id: number;
      lead_id: number;
      field_id: string;
      file_path: string;
      campaign_id: number;
      agent_id: number | null;
      vendor_id: number | null;
      client_id: number | null;
      client_delivery_status: string | null;
      created_by: number | null;
    }>(
      `SELECT lf.id, lf.lead_id, lf.field_id, lf.file_path,
              l.campaign_id, l.agent_id, l.vendor_id,
              COALESCE(cd.client_id, l.client_id) AS client_id,
              l.client_delivery_status, l.created_by
       FROM lead_files lf
       INNER JOIN leads l ON l.id = lf.lead_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE lf.id = ? LIMIT 1`,
      [fileId],
    );

    if (!row) {
      throw new NotFoundException('Lead file not found');
    }

    if (user.role === 'agent' || user.role === 'operations_agent') {
      if (row.agent_id !== user.id && row.created_by !== user.id) {
        throw new ForbiddenException('You can only download files for your own leads');
      }
    } else if (user.role === 'vendor_admin' || user.role === 'vendor_user') {
      const userVendorId = Number(user.vendorId || 0);
      if (userVendorId <= 0 || Number(row.vendor_id || 0) !== userVendorId) {
        throw new ForbiddenException('You can only download files for your vendor');
      }
      if (user.role === 'vendor_user' && row.agent_id !== user.id && row.created_by !== user.id) {
        throw new ForbiddenException('You can only download files for your own leads');
      }
    } else if (user.role === 'client_admin' || user.role === 'client_sdr') {
      const userClientId = Number(user.clientId || 0);
      if (
        userClientId <= 0 ||
        Number(row.client_id || 0) !== userClientId ||
        (row.client_delivery_status || 'Pending').trim() === 'Pending'
      ) {
        throw new ForbiddenException('You do not have permission to access this file');
      }
    } else if (!PRIVILEGED_ENTRY_ROLES.has(user.role)) {
      const isOwner = row.agent_id === user.id || row.created_by === user.id;
      if (!isOwner) {
        const allowedIds = await this.getAccessibleCampaignIds(user);
        if (allowedIds !== null && !allowedIds.includes(row.campaign_id)) {
          throw new ForbiddenException('You do not have permission to access this file');
        }
      }
    }

    return this.storageService.resolveDownload(row.file_path);
  }
}
