import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import AdmZip from 'adm-zip';
import * as crypto from 'node:crypto';
import * as path from 'node:path';
import * as XLSX from 'xlsx';
import {
  DynamicTableService,
  assertSafeIdentifier,
  normalizeFieldKey,
} from '../forms/dynamic-table.service';
import { extractDomain } from '../sales/sales.constants';
import { evaluateDuplicateLimit } from './lead-duplicate-rules.util';
import {
  LeadStorageService,
  RECORDING_ALLOWED_EXTS,
  RECORDING_MAX_BYTES,
  type UploadedFileLike,
} from './lead-storage.service';
import {
  type FormFieldSchema,
  dfNormalizeDuplicateValue,
  valueInAllowedOptions,
} from './leads-entry.service';

export interface BulkBaseField {
  key: string;
  label: string;
  required: boolean;
}

export interface BulkCustomField {
  key: string;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  duplicate_check: boolean;
  accepted_duplicates: number;
}

export interface BulkCampaignMeta {
  campaign: { id: number; name: string; code: string; client_id: number | null; status: string };
  form: { form_id: number; name: string } | null;
  table_name: string;
  base_fields: BulkBaseField[];
  custom_fields: BulkCustomField[];
  template_headers: string[];
  option_map: Record<string, string[]>;
  duplicate_rules: Array<{
    key: string;
    label: string;
    type: string;
    accepted_duplicates: number;
  }>;
}

export const BULK_MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB spreadsheet
export const BULK_MAX_ROWS = 10000;
export const BULK_ZIP_MAX_BYTES = 150 * 1024 * 1024; // 150 MB compressed
export const BULK_ZIP_MAX_ENTRIES = 500;
export const BULK_ZIP_MAX_UNCOMPRESSED_BYTES = 250 * 1024 * 1024; // 250 MB zip-bomb guard

const PRIVILEGED_BULK_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'sales_director',
  'sales_manager',
]);

// Exact 15 legacy base fields from modules/leads/bulk-upload.php:26-42
export const LEGACY_BULK_BASE_FIELDS: BulkBaseField[] = [
  { key: 'first_name', label: 'First Name', required: true },
  { key: 'last_name', label: 'Last Name', required: true },
  { key: 'job_title', label: 'Job Title', required: true },
  { key: 'email', label: 'Email', required: true },
  { key: 'prospect_linkedin_link', label: 'LinkedIn', required: true },
  { key: 'contact_phone', label: 'Phone', required: true },
  { key: 'industry', label: 'Industry', required: true },
  { key: 'company_linkedin_link', label: 'Company LinkedIn', required: true },
  { key: 'company_name', label: 'Company Name', required: true },
  { key: 'company_website', label: 'Company Website', required: true },
  { key: 'employee_size', label: 'Employee Size', required: true },
  { key: 'country', label: 'Country', required: true },
  {
    key: 'software_implementation_timeline',
    label: 'Implementation Timeline',
    required: true,
  },
  { key: 'lead_comment', label: 'Comment', required: true },
  { key: 'recording_file', label: 'Recording File (ZIP)', required: false },
];

// Exact $skipNorms from modules/leads/bulk-upload.php:44-61
const SKIP_NORMS = new Set(
  [
    'first_name',
    'firstname',
    'first',
    'given_name',
    'last_name',
    'lastname',
    'last',
    'surname',
    'family_name',
    'full_name',
    'name',
    'contact_name',
    'job_title',
    'jobtitle',
    'title',
    'designation',
    'email',
    'email_address',
    'emailaddress',
    'linkedin',
    'linkedin_link',
    'linkedin_url',
    'linkedin_profile',
    'linkedinprofile',
    'prospect_linkedin_link',
    'phone',
    'contact_phone',
    'phone_number',
    'mobile',
    'mobile_number',
    'contact_number',
    'company',
    'company_name',
    'companyname',
    'organization',
    'organisation',
    'account_name',
    'company_linkedin',
    'company_linkedin_link',
    'company_linkedin_url',
    'companylinkedin',
    'companylinkedinurl',
    'company_size',
    'employee_size',
    'employee_sizes',
    'employees',
    'headcount',
    'country',
    'country_name',
    'location',
    'industry',
    'company_website',
    'website',
    'company_site',
    'domain',
    'implementation_timeline',
    'software_implementation_timeline',
    'timeline',
    'when_is_your_company_planning_to_implement_new_software',
    'lead_comment',
    'comment',
    'notes',
  ].map((s) => normalizeFieldKey(s)),
);

function sanitizeCell(raw: unknown, maxLen = 500): string {
  let v = String(raw ?? '');
  v = v.replace(/\0/g, '').replace(/\r/g, '\n');
  v = v.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  v = v.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
  if (maxLen > 0 && v.length > maxLen) v = v.slice(0, maxLen);
  return v;
}

function neutralizeCsvFormula(raw: string): string {
  const s = sanitizeCell(raw, 500);
  if (s !== '' && ['=', '+', '-', '@'].includes(s[0])) {
    return `'${s}`;
  }
  return s;
}

function escapeCsvField(val: string): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

@Injectable()
export class LeadsBulkService extends BaseRepository {
  constructor(
    private readonly dynamicTableService: DynamicTableService,
    private readonly storageService: LeadStorageService,
  ) {
    super();
  }

  private async getAccessibleCampaignIds(user: AuthUser): Promise<number[] | null> {
    if (PRIVILEGED_BULK_ROLES.has(user.role)) return null;

    const ids = new Set<number>();
    const rows = await this.findMany<{ campaign_id: number }>(
      `SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?
       UNION
       SELECT campaign_id FROM operations_campaign_assignments WHERE user_id = ?
       UNION
       SELECT tc.campaign_id FROM team_campaigns tc
       INNER JOIN team_members tm ON tm.team_id = tc.team_id
       WHERE tm.user_id = ?`,
      [user.id, user.id, user.id],
    ).catch(() => [] as Array<{ campaign_id: number }>);
    for (const r of rows) ids.add(Number(r.campaign_id));

    if (user.role.startsWith('vendor') && Number(user.vendorId || 0) > 0) {
      const vRows = await this.findMany<{ campaign_id: number }>(
        'SELECT campaign_id FROM vendor_campaign_map WHERE vendor_id = ?',
        [Number(user.vendorId)],
      ).catch(() => [] as Array<{ campaign_id: number }>);
      for (const r of vRows) ids.add(Number(r.campaign_id));
    }

    return Array.from(ids);
  }

  async listAuthorizedBulkCampaigns(user: AuthUser) {
    const allowedIds = await this.getAccessibleCampaignIds(user);
    if (allowedIds !== null && allowedIds.length === 0) return [];

    let whereExtra = '';
    const params: unknown[] = [];
    if (allowedIds !== null) {
      whereExtra = ` AND c.id IN (${allowedIds.map(() => '?').join(',')})`;
      params.push(...allowedIds);
    }

    const rows = await this.findMany<{
      id: number;
      name: string;
      code: string | null;
      status: string;
      form_id: number;
      form_name: string;
    }>(
      `SELECT c.id, c.name, cd.code, COALESCE(cd.status, 'Draft') AS status,
              cf.form_id, f.name AS form_name
       FROM campaigns c
       INNER JOIN campaign_details cd ON cd.campaign_id = c.id
       INNER JOIN campaign_forms cf ON cf.campaign_id = c.id
       INNER JOIN forms f ON f.id = cf.form_id
       WHERE cd.status IN ('Active', 'Live')${whereExtra}
       ORDER BY c.name ASC, c.id DESC`,
      params,
    );
    return rows;
  }

  async getBulkCampaignMeta(campaignId: number, user: AuthUser): Promise<BulkCampaignMeta> {
    const camp = await this.findOne<{
      id: number;
      name: string;
      code: string | null;
      client_id: number | null;
      status: string;
    }>(
      `SELECT c.id, c.name, cd.code, cd.client_id, COALESCE(cd.status, 'Draft') AS status
       FROM campaigns c
       LEFT JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE c.id = ? LIMIT 1`,
      [campaignId],
    );
    if (!camp) {
      throw new NotFoundException(`Campaign ${campaignId} not found`);
    }

    const allowedIds = await this.getAccessibleCampaignIds(user);
    if (allowedIds !== null && !allowedIds.includes(campaignId)) {
      throw new ForbiddenException('You are not authorized for this campaign');
    }
    if (!['Active', 'Live'].includes(camp.status)) {
      throw new BadRequestException(
        `Campaign "${camp.name}" is ${camp.status} and cannot accept bulk uploads`,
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
      throw new BadRequestException('Campaign does not have an assigned form');
    }

    const tableName = await this.dynamicTableService.resolveTableName(campaignId);
    if (!tableName) {
      throw new BadRequestException('Dynamic lead table not provisioned for this campaign');
    }
    const tblExists = await this.findOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
      [tableName],
    );
    if (Number(tblExists?.cnt || 0) === 0) {
      throw new BadRequestException(`Dynamic table ${tableName} does not exist`);
    }

    let schemaFields: FormFieldSchema[] = [];
    try {
      const parsed = JSON.parse(formRow.schema_json || '{}') as { fields?: FormFieldSchema[] };
      if (Array.isArray(parsed.fields)) schemaFields = parsed.fields;
    } catch {
      schemaFields = [];
    }

    const schemaByKey = new Map<string, FormFieldSchema>();
    for (const sf of schemaFields) {
      if (!sf || sf.visible === false) continue;
      const nk = normalizeFieldKey(sf.key || sf.label || '');
      if (nk) schemaByKey.set(nk, sf);
    }

    // Legacy bulk-upload.php:94-103 base fields + schema required overrides
    const baseFields: BulkBaseField[] = LEGACY_BULK_BASE_FIELDS.map((bf) => {
      let req = bf.required;
      const sf = schemaByKey.get(normalizeFieldKey(bf.key));
      if (sf && typeof sf.required === 'boolean') {
        req = sf.required;
      }
      return { ...bf, required: req };
    });

    // Legacy bulk-upload.php:105-143 visible non-file custom fields
    const customFields: BulkCustomField[] = [];
    const seenNorms = new Set<string>();
    const optionMap: Record<string, string[]> = {};
    const duplicateRules: BulkCampaignMeta['duplicate_rules'] = [];

    // Extract options for base select fields if defined in schema
    const baseOptionAliases: Record<string, string[]> = {
      industry: ['industry'],
      employee_size: ['employee_size', 'company_size'],
      country: ['country'],
      software_implementation_timeline: ['software_implementation_timeline', 'implementation_timeline'],
    };
    for (const [baseKey, aliases] of Object.entries(baseOptionAliases)) {
      for (const alias of aliases) {
        const sf = schemaByKey.get(alias);
        if (sf?.options?.length) {
          optionMap[baseKey] = Array.from(
            new Set(sf.options.map((o) => String(o).trim()).filter(Boolean)),
          );
          break;
        }
      }
    }

    for (const sf of schemaFields) {
      if (!sf || sf.visible === false) continue;
      const rawKey = (sf.key || '').trim();
      if (!rawKey) continue;
      const nk = normalizeFieldKey(rawKey);
      const nl = normalizeFieldKey(sf.label || rawKey);
      const t = (sf.type || 'text').toLowerCase().trim();

      if (sf.duplicate_check) {
        duplicateRules.push({
          key: nk,
          label: sf.label || rawKey,
          type: t,
          accepted_duplicates:
            typeof sf.accepted_duplicates === 'number' && !Number.isNaN(sf.accepted_duplicates)
              ? sf.accepted_duplicates
              : 1,
        });
      }

      if (t === 'file' || t === 'file_upload') continue;
      if (SKIP_NORMS.has(nk) || SKIP_NORMS.has(nl)) continue;
      if (seenNorms.has(nk) || seenNorms.has(nl)) continue;
      if (nk) seenNorms.add(nk);
      if (nl) seenNorms.add(nl);

      const opts = Array.isArray(sf.options)
        ? Array.from(new Set(sf.options.map((o) => String(o).trim()).filter(Boolean)))
        : [];
      if (opts.length > 0) {
        optionMap[nk] = opts;
      }

      customFields.push({
        key: nk,
        label: sf.label || rawKey,
        type: t,
        options: opts,
        required: Boolean(sf.required),
        duplicate_check: Boolean(sf.duplicate_check),
        accepted_duplicates:
          typeof sf.accepted_duplicates === 'number' && !Number.isNaN(sf.accepted_duplicates)
            ? sf.accepted_duplicates
            : 1,
      });
    }

    const templateHeaders = Array.from(
      new Set([
        ...baseFields.map((b) => b.key),
        ...customFields.map((c) => c.key),
      ]),
    );

    return {
      campaign: {
        id: camp.id,
        name: camp.name,
        code: camp.code || `CMP_${camp.id}`,
        client_id: camp.client_id ?? null,
        status: camp.status,
      },
      form: { form_id: formRow.form_id, name: formRow.form_name },
      table_name: tableName,
      base_fields: baseFields,
      custom_fields: customFields,
      template_headers: templateHeaders,
      option_map: optionMap,
      duplicate_rules: duplicateRules,
    };
  }

  async generateTemplate(
    campaignId: number,
    format: 'csv' | 'xlsx',
    user: AuthUser,
  ): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
    const meta = await this.getBulkCampaignMeta(campaignId, user);
    const headers = meta.template_headers;
    const idx = new Map(headers.map((h, i) => [h, i]));

    const acceptedInfo: Record<string, string> = {
      email: 'valid email',
      contact_phone: 'digits only',
      prospect_linkedin_link: 'URL',
      company_website: 'domain or URL',
      recording_file: 'file name inside ZIP (optional)',
    };

    let maxOptRows = 1;
    for (const h of headers) {
      const cnt = meta.option_map[h]?.length || 0;
      if (cnt > maxOptRows) maxOptRows = cnt;
    }

    const acceptedRows: string[][] = [];
    for (let i = 0; i < maxOptRows; i++) {
      const row = Array(headers.length).fill('');
      if (i === 0) row[0] = '#ACCEPTED_VALUES';
      headers.forEach((h, ci) => {
        if (meta.option_map[h]?.[i]) {
          row[ci] = meta.option_map[h][i];
        } else if (i === 0 && acceptedInfo[h]) {
          row[ci] = acceptedInfo[h];
        }
      });
      acceptedRows.push(row);
    }

    const sampleRow = Array(headers.length).fill('');
    const setSample = (k: string, val: string) => {
      const pos = idx.get(k);
      if (pos !== undefined) sampleRow[pos] = val;
    };
    setSample('first_name', '#SAMPLE');
    setSample('last_name', 'ROW');
    setSample('job_title', 'Manager');
    setSample('email', 'john.doe@example.com');
    setSample('contact_phone', '15550123');
    setSample('company_name', 'Example Inc');
    setSample('country', 'United States');
    setSample('recording_file', 'LD20260529ABC123.mp3');
    for (const cf of meta.custom_fields) {
      if (cf.options.length > 0) {
        setSample(cf.key, cf.options[0]);
      }
    }

    const rowsOut = [headers, ...acceptedRows, sampleRow];

    if (format === 'csv') {
      const csvText = rowsOut
        .map((r) => r.map((cell) => escapeCsvField(cell)).join(','))
        .join('\r\n');
      return {
        buffer: Buffer.from('\uFEFF' + csvText, 'utf-8'),
        filename: `bulk_upload_template_campaign_${campaignId}.csv`,
        mimeType: 'text/csv; charset=utf-8',
      };
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rowsOut);
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    const outBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return {
      buffer: outBuf,
      filename: `bulk_upload_template_campaign_${campaignId}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
  }

  private parseSpreadsheet(file: UploadedFileLike): string[][] {
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('Spreadsheet file is empty');
    }
    if (file.size > BULK_MAX_FILE_BYTES) {
      throw new BadRequestException('Spreadsheet file exceeds 20 MB limit');
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
      throw new BadRequestException('Only .csv, .xlsx, or .xls files are supported');
    }

    const wb = XLSX.read(file.buffer, { type: 'buffer', raw: false });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      throw new BadRequestException('Spreadsheet contains no sheets');
    }
    const ws = wb.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    return rows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []));
  }

  private parseAndValidateZip(zipFile: UploadedFileLike): {
    zip: AdmZip;
    entryByLowerBase: Map<string, string | null>;
  } {
    if (!zipFile || !zipFile.buffer || zipFile.size <= 0) {
      throw new BadRequestException('Recordings ZIP file is empty');
    }
    if (zipFile.size > BULK_ZIP_MAX_BYTES) {
      throw new BadRequestException('Recordings ZIP exceeds 150 MB limit');
    }
    const ext = path.extname(zipFile.originalname || '').toLowerCase();
    if (ext !== '.zip') {
      throw new BadRequestException('Recordings archive must be a .zip file');
    }

    let zip: AdmZip;
    try {
      zip = new AdmZip(zipFile.buffer);
    } catch {
      throw new BadRequestException('Unable to read Recordings ZIP archive');
    }

    const entries = zip.getEntries();
    if (entries.length > BULK_ZIP_MAX_ENTRIES) {
      throw new BadRequestException(
        `Recordings ZIP exceeds maximum ${BULK_ZIP_MAX_ENTRIES} entries`,
      );
    }

    let totalUncompressed = 0;
    const entryByLowerBase = new Map<string, string | null>();

    for (const entry of entries) {
      if (entry.isDirectory) continue;
      const rawName = (entry.entryName || '').replace(/\\/g, '/');
      if (rawName.includes('\0') || rawName.includes('..') || rawName.startsWith('/')) {
        throw new BadRequestException(`Unsafe ZIP entry path rejected: ${rawName}`);
      }
      const uncompSize = Number(entry.header?.size || 0);
      totalUncompressed += uncompSize;
      if (totalUncompressed > BULK_ZIP_MAX_UNCOMPRESSED_BYTES) {
        throw new BadRequestException('Recordings ZIP uncompressed size exceeds 250 MB safety limit');
      }

      const base = path.posix.basename(rawName).trim();
      if (!base) continue;
      const audioExt = path.extname(base).slice(1).toLowerCase();
      if (!audioExt || !RECORDING_ALLOWED_EXTS.has(audioExt)) continue;

      const lower = base.toLowerCase();
      if (entryByLowerBase.has(lower)) {
        entryByLowerBase.set(lower, null); // Ambiguous duplicate filename
      } else {
        entryByLowerBase.set(lower, entry.entryName);
      }
    }

    return { zip, entryByLowerBase };
  }

  async processBulkUpload(
    campaignId: number,
    spreadsheet: UploadedFileLike,
    recordingsZip: UploadedFileLike | null,
    user: AuthUser,
    idempotencyKey?: string,
    ipAddress?: string | null,
  ) {
    const meta = await this.getBulkCampaignMeta(campaignId, user);

    // Deterministic 40-char run token when idempotencyKey provided; prevents duplicate imports on retry
    const token = idempotencyKey
      ? crypto
          .createHash('sha256')
          .update(`${campaignId}:${user.id}:${idempotencyKey}`)
          .digest('hex')
          .slice(0, 40)
      : `${new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14)}_${crypto
          .randomBytes(6)
          .toString('hex')}`.slice(0, 40);

    const payloadHash = crypto
      .createHash('sha256')
      .update(spreadsheet.buffer)
      .update(recordingsZip?.buffer || Buffer.alloc(0))
      .digest('hex');

    const existingRun = await this.findOne<{
      id: number;
      token: string;
      total_rows: number;
      inserted_rows: number;
      rejected_rows: number;
      meta_json: string | null;
      finished_at: string | null;
    }>(
      'SELECT id, token, total_rows, inserted_rows, rejected_rows, meta_json, finished_at FROM lead_upload_runs WHERE token = ? LIMIT 1',
      [token],
    );
    if (existingRun) {
      let existingHash: string | null = null;
      try {
        existingHash = existingRun.meta_json
          ? (JSON.parse(existingRun.meta_json) as { payload_hash?: string }).payload_hash ?? null
          : null;
      } catch {
        existingHash = null;
      }
      if (existingHash && existingHash !== payloadHash) {
        throw new ConflictException(
          'Idempotency key cannot be reused with a different upload payload',
        );
      }
      if (!existingRun.finished_at) {
        throw new ConflictException(
          `Bulk upload run #${existingRun.id} with this idempotency key is in progress or interrupted`,
        );
      }
      return {
        run_id: existingRun.id,
        token: existingRun.token,
        campaign_id: campaignId,
        total_rows: existingRun.total_rows,
        inserted_rows: existingRun.inserted_rows,
        rejected_rows: existingRun.rejected_rows,
        idempotent_replay: true,
      };
    }

    const rowsAll = this.parseSpreadsheet(spreadsheet);
    if (rowsAll.length === 0) {
      throw new BadRequestException('Header row is missing');
    }

    const rawHeader = rowsAll[0];
    const headerNorms: string[] = [];
    const headerCounts = new Map<string, number>();
    const colIndexMap = new Map<string, number>();

    rawHeader.forEach((h, i) => {
      const hn = normalizeFieldKey(h) || `col_${i}`;
      headerNorms.push(hn);
      if (hn !== 'error_reason') {
        headerCounts.set(hn, (headerCounts.get(hn) || 0) + 1);
        if (!colIndexMap.has(hn)) colIndexMap.set(hn, i);
      }
    });

    // Reject duplicate headers
    const dupHeaders = Array.from(headerCounts.entries())
      .filter(([, cnt]) => cnt > 1)
      .map(([name]) => name);
    if (dupHeaders.length > 0) {
      throw new BadRequestException(`Duplicate header columns found: ${dupHeaders.join(', ')}`);
    }

    // Validate required columns & unknown columns
    const expectedCols = [
      ...meta.base_fields.filter((b) => b.key !== 'recording_file').map((b) => b.key),
      ...meta.custom_fields.map((c) => c.key),
    ];
    const missingCols = expectedCols.filter((k) => !colIndexMap.has(normalizeFieldKey(k)));
    if (missingCols.length > 0) {
      throw new BadRequestException(`Missing required columns: ${missingCols.join(', ')}`);
    }

    const allowedHeaderSet = new Set(meta.template_headers.map((h) => normalizeFieldKey(h)));
    const unknownCols = headerNorms.filter(
      (hn) => hn !== 'error_reason' && !allowedHeaderSet.has(hn),
    );
    if (unknownCols.length > 0) {
      throw new BadRequestException(`Unknown columns in upload: ${unknownCols.join(', ')}`);
    }

    const zipParsed = recordingsZip ? this.parseAndValidateZip(recordingsZip) : null;
    if (zipParsed && !colIndexMap.has('recording_file')) {
      throw new BadRequestException(
        'When uploading a Recordings ZIP, the file must include column: recording_file',
      );
    }

    // Filter out template helper rows & empty rows
    const dataRows: Array<{ rowNum: number; cells: string[] }> = [];
    for (let i = 1; i < rowsAll.length; i++) {
      const cells = rowsAll[i];
      const nonEmpty = cells.some((c) => sanitizeCell(c) !== '');
      if (!nonEmpty) continue;
      const firstCell = sanitizeCell(cells[0] ?? '').toUpperCase();
      if (firstCell === '#ACCEPTED_VALUES' || firstCell === '#SAMPLE') continue;
      dataRows.push({ rowNum: i + 1, cells });
    }

    if (dataRows.length > BULK_MAX_ROWS) {
      throw new BadRequestException(`Maximum ${BULK_MAX_ROWS} rows allowed per upload`);
    }

    // Create lead_upload_runs row
    const runRes = await this.execute(
      `INSERT INTO lead_upload_runs
       (token, source, campaign_id, uploaded_by, original_filename, total_rows, inserted_rows, rejected_rows, meta_json, created_at)
       VALUES (?, 'bulk_upload', ?, ?, ?, ?, 0, 0, ?, UTC_TIMESTAMP())`,
      [
        token,
        campaignId,
        user.id,
        sanitizeCell(spreadsheet.originalname, 250),
        dataRows.length,
        JSON.stringify({ payload_hash: payloadHash }),
      ],
    );
    const runId = runRes.insertId;

    const logRejection = async (
      rowNum: number,
      rowObj: Record<string, string>,
      reason: string,
      fieldKey: string,
    ) => {
      await this.execute(
        `INSERT INTO lead_upload_rejections (run_id, row_num, row_json, reason_json, created_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
        [
          runId,
          rowNum,
          JSON.stringify(rowObj),
          JSON.stringify({ field: fieldKey, reason }),
        ],
      );
    };

    const safeTable = assertSafeIdentifier(meta.table_name, 'table');
    const dynColsRows = await this.findMany<{ col: string }>(
      `SELECT COLUMN_NAME AS col FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
      [safeTable],
    );
    const existingDynCols = new Set(dynColsRows.map((c) => c.col.toLowerCase()));

    // In-batch duplicate counters (key -> normalizedValue -> count)
    const batchCounts = new Map<string, Map<string, number>>();
    let insertedRows = 0;
    let rejectedRows = 0;

    for (const item of dataRows) {
      const rowObj: Record<string, string> = {};
      for (const h of meta.template_headers) {
        const idx = colIndexMap.get(normalizeFieldKey(h));
        rowObj[h] = idx !== undefined ? sanitizeCell(item.cells[idx] ?? '', 500) : '';
      }

      let rejectReason = '';
      let rejectField = '';

      // 1. Required fields check
      for (const bf of meta.base_fields) {
        if (bf.key === 'recording_file') continue;
        if (bf.required && !rowObj[bf.key]) {
          rejectReason = `${bf.label} is required`;
          rejectField = bf.key;
          break;
        }
      }
      if (!rejectReason) {
        for (const cf of meta.custom_fields) {
          if (cf.required && !rowObj[cf.key]) {
            rejectReason = `${cf.label} is required`;
            rejectField = cf.key;
            break;
          }
        }
      }

      // 2. Email & option checks
      if (!rejectReason && rowObj.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rowObj.email)) {
        rejectReason = 'Invalid Email format';
        rejectField = 'email';
      }

      if (!rejectReason) {
        const optChecks: Array<{ key: string; label: string }> = [
          { key: 'industry', label: 'Industry' },
          { key: 'employee_size', label: 'Employee Size' },
          { key: 'country', label: 'Country' },
          { key: 'software_implementation_timeline', label: 'Implementation Timeline' },
          ...meta.custom_fields
            .filter((c) => c.options.length > 0 && ['select', 'radio'].includes(c.type))
            .map((c) => ({ key: c.key, label: c.label })),
        ];
        for (const chk of optChecks) {
          const val = rowObj[chk.key];
          const opts = meta.option_map[chk.key];
          if (val && opts && opts.length > 0 && !valueInAllowedOptions(val, opts)) {
            rejectReason = `Invalid value "${val}" for ${chk.label}`;
            rejectField = chk.key;
            break;
          }
        }
      }

      // 3. Recording ZIP check
      const recNames: string[] = [];
      if (!rejectReason) {
        const rawRec = rowObj.recording_file || '';
        if (rawRec) {
          const parts = (rawRec.includes('|') ? rawRec.split('|') : rawRec.split(','))
            .map((p) => path.posix.basename(p.replace(/\\/g, '/').replace(/\0/g, '')).trim())
            .filter(Boolean);
          recNames.push(...Array.from(new Set(parts)));
        }

        if (zipParsed && recNames.length === 0) {
          rejectReason = 'recording_file is required when uploading Recordings ZIP';
          rejectField = 'recording_file';
        } else if (!zipParsed && recNames.length > 0) {
          rejectReason = 'recording_file provided but no Recordings ZIP uploaded';
          rejectField = 'recording_file';
        } else if (zipParsed && recNames.length > 0) {
          for (const fn of recNames) {
            const ext = path.extname(fn).slice(1).toLowerCase();
            if (!ext || !RECORDING_ALLOWED_EXTS.has(ext)) {
              rejectReason = `Invalid recording extension: ${fn}`;
              rejectField = 'recording_file';
              break;
            }
            const lower = fn.toLowerCase();
            if (!zipParsed.entryByLowerBase.has(lower)) {
              rejectReason = `Recording not found in ZIP: ${fn}`;
              rejectField = 'recording_file';
              break;
            }
            if (zipParsed.entryByLowerBase.get(lower) === null) {
              rejectReason = `Duplicate recording name in ZIP: ${fn}`;
              rejectField = 'recording_file';
              break;
            }
          }
        }
      }

      if (rejectReason) {
        rejectedRows++;
        await logRejection(item.rowNum, rowObj, rejectReason, rejectField);
        continue;
      }

      // Derive company_domain
      const domain =
        extractDomain(rowObj.company_website) ||
        extractDomain(rowObj.email) ||
        null;

      // Save recording files before DB transaction (compensate on failure)
      const savedFiles: Array<{ relativePath: string }> = [];
      try {
        if (zipParsed && recNames.length > 0) {
          for (const fn of recNames) {
            const entryName = zipParsed.entryByLowerBase.get(fn.toLowerCase())!;
            const buf = zipParsed.zip.readFile(entryName);
            if (!buf || buf.length === 0 || buf.length > RECORDING_MAX_BYTES) {
              throw new BadRequestException(`Invalid recording size in ZIP: ${fn}`);
            }
            const saved = await this.storageService.saveRecording({
              fieldname: 'recording',
              originalname: fn,
              mimetype: 'audio/mpeg',
              size: buf.length,
              buffer: buf,
            });
            savedFiles.push(saved);
          }
        }

        const primaryRecPath = savedFiles[0]?.relativePath || null;

        await withTransaction(async (conn) => {
          const lockName = `df_lead_dup_${campaignId}`;
          await conn.query('SELECT GET_LOCK(?, 10)', [lockName]);
          try {
            // 4. Duplicate limits (baseCounts + batchCounts)
            for (const rule of meta.duplicate_rules) {
              const rawVal =
                rowObj[rule.key] ||
                (rule.key === 'phone' ? rowObj.contact_phone : '') ||
                (rule.key === 'linkedin_profile' ? rowObj.prospect_linkedin_link : '');
              const normVal = dfNormalizeDuplicateValue(rule.key, rule.type, rawVal || '');
              if (!normVal) continue;

              const leadsColMap: Record<string, string> = {
                email: 'email',
                contact_phone: 'contact_phone',
                phone: 'contact_phone',
                company_name: 'company_name',
                company_website: 'company_website',
                prospect_linkedin_link: 'linkedin_link',
                linkedin_link: 'linkedin_link',
              };
              const coreCol = leadsColMap[rule.key];
              let dbCount = 0;
              if (coreCol) {
                const safeCol = assertSafeIdentifier(coreCol, 'column');
                const rows = await this.findMany<{ val: string }>(
                  `SELECT ${safeCol} AS val FROM leads WHERE campaign_id = ? AND ${safeCol} IS NOT NULL`,
                  [campaignId],
                  conn,
                );
                dbCount = rows.filter(
                  (r) => dfNormalizeDuplicateValue(rule.key, rule.type, String(r.val || '')) === normVal,
                ).length;
              } else if (existingDynCols.has(rule.key.toLowerCase())) {
                const safeCol = assertSafeIdentifier(rule.key, 'column');
                const rows = await this.findMany<{ val: string }>(
                  `SELECT ${safeCol} AS val FROM \`${safeTable}\` WHERE campaign_id = ? AND ${safeCol} IS NOT NULL`,
                  [campaignId],
                  conn,
                );
                dbCount = rows.filter(
                  (r) => dfNormalizeDuplicateValue(rule.key, rule.type, String(r.val || '')) === normVal,
                ).length;
              }

              const { effectiveLimit, currentCount, blocked } = evaluateDuplicateLimit(
                dbCount,
                0,
                rule.accepted_duplicates,
              );
              if (blocked) {
                throw new BadRequestException(
                  `${rule.label} duplicate limit reached (allowed: ${effectiveLimit}, current: ${currentCount})`,
                );
              }
            }

            // 5. 90-day client Delivered domain suppression
            if (meta.campaign.client_id && domain) {
              const sup = await this.findOne<{ id: number }>(
                `SELECT l.id
                 FROM leads l
                 INNER JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
                 WHERE cd.client_id = ?
                   AND l.client_delivery_status = 'Delivered'
                   AND LOWER(TRIM(l.company_domain)) = ?
                   AND COALESCE(l.qa_updated_at, l.updated_at_utc, l.created_at_utc, l.created_at) >= (UTC_TIMESTAMP() - INTERVAL 90 DAY)
                 LIMIT 1`,
                [meta.campaign.client_id, domain.toLowerCase()],
                conn,
              );
              if (sup) {
                throw new BadRequestException(
                  `Domain "${domain.toLowerCase()}" is under 90-day client Delivered suppression`,
                );
              }
            }

            // 6. Insert lead across core, form_submissions, dynamic table, lead_activity & lead_files
            const now = new Date();
            const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(
              2,
              '0',
            )}${String(now.getUTCDate()).padStart(2, '0')}`;
            const leadCode = `LD${datePart}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

            const leadRes = await this.execute(
              `INSERT INTO leads (
                lead_id, campaign_id, campaign_name, agent_id, agent_name,
                first_name, last_name, job_title, email, linkedin_link,
                contact_phone, industry, company_name, company_size, country,
                recording_path, qa_status, form_done, ip_address,
                created_by, updated_by, created_at_utc, updated_at_utc,
                created_at_source, updated_at_source, timezone_migrated,
                lead_comment, client_id, vendor_id, lead_source, assigned_to_user,
                client_delivery_status, company_domain, company_website,
                company_linkedin, software_implementation_timeline
              ) VALUES (
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, 'Pending', 'Yes', ?,
                ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(),
                'bulk_upload_utc', 'bulk_upload_utc', 1,
                ?, ?, ?, ?, ?,
                'Pending', ?, ?,
                ?, ?
              )`,
              [
                leadCode,
                campaignId,
                meta.campaign.name,
                user.id,
                user.fullName || user.username,
                rowObj.first_name || null,
                rowObj.last_name || null,
                rowObj.job_title || null,
                rowObj.email || null,
                rowObj.prospect_linkedin_link || null,
                rowObj.contact_phone || null,
                rowObj.industry || null,
                rowObj.company_name || null,
                rowObj.employee_size || null,
                rowObj.country || null,
                primaryRecPath,
                ipAddress || null,
                user.id,
                user.id,
                rowObj.lead_comment || null,
                meta.campaign.client_id,
                user.vendorId || null,
                user.role.startsWith('vendor') ? 'Vendor' : 'BulkUpload',
                user.id,
                domain,
                rowObj.company_website || null,
                rowObj.company_linkedin_link || null,
                rowObj.software_implementation_timeline || null,
              ],
              conn,
            );
            const numericLeadId = leadRes.insertId;

            if (meta.form?.form_id) {
              await this.execute(
                `INSERT INTO form_submissions (form_id, campaign_id, lead_id, submitted_by, submitted_at, data_json)
                 VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?)`,
                [meta.form.form_id, campaignId, numericLeadId, user.id, JSON.stringify(rowObj)],
                conn,
              );
            }

            // Dynamic table insert
            const dynRecord: Record<string, unknown> = {
              id: numericLeadId,
              campaign_id: campaignId,
              campaign_code: meta.campaign.code,
              client_id: meta.campaign.client_id,
              lead_code: leadCode,
              created_by: user.id,
              updated_by: user.id,
              qa_status: 'Pending',
              client_delivery_status: 'Pending',
              lead_status: 'Pending',
              ip_address: ipAddress || null,
              recording_file_path: primaryRecPath,
              vendor_id: user.vendorId || null,
              lead_source: user.role.startsWith('vendor') ? 'Vendor' : 'BulkUpload',
              assigned_to_user: user.id,
              agent_id: user.id,
              agent_name: user.fullName || user.username,
              first_name: rowObj.first_name || null,
              last_name: rowObj.last_name || null,
              job_title: rowObj.job_title || null,
              email: rowObj.email || null,
              phone: rowObj.contact_phone || null,
              linkedin_profile: rowObj.prospect_linkedin_link || null,
              company_name: rowObj.company_name || null,
              company_website: rowObj.company_website || null,
              industry: rowObj.industry || null,
              employee_size: rowObj.employee_size || null,
              country: rowObj.country || null,
              company_linkedin: rowObj.company_linkedin_link || null,
              lead_comment: rowObj.lead_comment || null,
              software_implementation_timeline: rowObj.software_implementation_timeline || null,
            };
            for (const cf of meta.custom_fields) {
              if (existingDynCols.has(cf.key.toLowerCase()) && !(cf.key in dynRecord)) {
                dynRecord[cf.key] = rowObj[cf.key] || null;
              }
            }

            const dynCols: string[] = [];
            const dynVals: unknown[] = [];
            for (const [col, val] of Object.entries(dynRecord)) {
              if (existingDynCols.has(col.toLowerCase())) {
                dynCols.push(`\`${assertSafeIdentifier(col, 'column')}\``);
                dynVals.push(val);
              }
            }
            if (existingDynCols.has('created_at')) {
              dynCols.push('`created_at`');
              dynVals.push(now);
            }
            if (existingDynCols.has('updated_at')) {
              dynCols.push('`updated_at`');
              dynVals.push(now);
            }
            if (dynCols.length > 0) {
              await this.execute(
                `INSERT INTO \`${safeTable}\` (${dynCols.join(', ')}) VALUES (${dynCols.map(() => '?').join(', ')})`,
                dynVals,
                conn,
              );
            }

            for (const sf of savedFiles) {
              await this.execute(
                `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
                 VALUES (?, 'call_recording', ?, UTC_TIMESTAMP())`,
                [numericLeadId, sf.relativePath],
                conn,
              );
            }

            await this.execute(
              `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
               VALUES (?, ?, 'lead_bulk_imported', ?, UTC_TIMESTAMP())`,
              [numericLeadId, user.id, JSON.stringify({ run_id: runId, token, row_num: item.rowNum })],
              conn,
            );
          } finally {
            await conn.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => undefined);
          }
        });

        // Increment batchCounts only for accepted rows
        for (const rule of meta.duplicate_rules) {
          const rawVal = rowObj[rule.key] || '';
          const normVal = dfNormalizeDuplicateValue(rule.key, rule.type, rawVal);
          if (!normVal) continue;
          if (!batchCounts.has(rule.key)) batchCounts.set(rule.key, new Map());
          const map = batchCounts.get(rule.key)!;
          map.set(normVal, (map.get(normVal) || 0) + 1);
        }
        insertedRows++;
      } catch (err) {
        await this.storageService.deleteFiles(savedFiles.map((s) => s.relativePath));
        rejectedRows++;
        const msg = err instanceof Error ? err.message : 'Row import failed';
        await logRejection(item.rowNum, rowObj, msg, 'validation');
      }
    }

    await this.execute(
      `UPDATE lead_upload_runs
       SET total_rows = ?, inserted_rows = ?, rejected_rows = ?, finished_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [dataRows.length, insertedRows, rejectedRows, runId],
    );

    return {
      run_id: runId,
      token,
      campaign_id: campaignId,
      total_rows: dataRows.length,
      inserted_rows: insertedRows,
      rejected_rows: rejectedRows,
      idempotent_replay: false,
    };
  }

  async listUploadRuns(user: AuthUser, page = 1, perPage = 20) {
    const p = Math.max(1, page);
    const pp = Math.min(100, Math.max(5, perPage));
    const offset = (p - 1) * pp;

    const isPriv = PRIVILEGED_BULK_ROLES.has(user.role);
    const whereSql = isPriv ? '1=1' : 'r.uploaded_by = ?';
    const params: unknown[] = isPriv ? [] : [user.id];

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM lead_upload_runs r WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total || 0);

    const items = await this.findMany<{
      id: number;
      token: string;
      campaign_id: number;
      campaign_name: string | null;
      uploaded_by: number;
      uploader_name: string | null;
      original_filename: string | null;
      total_rows: number;
      inserted_rows: number;
      rejected_rows: number;
      created_at: string | null;
      finished_at: string | null;
    }>(
      `SELECT r.id, r.token, r.campaign_id, c.name AS campaign_name,
              r.uploaded_by, u.full_name AS uploader_name,
              r.original_filename, r.total_rows, r.inserted_rows, r.rejected_rows,
              r.created_at, r.finished_at
       FROM lead_upload_runs r
       LEFT JOIN campaigns c ON c.id = r.campaign_id
       LEFT JOIN users u ON u.id = r.uploaded_by
       WHERE ${whereSql}
       ORDER BY r.id DESC
       LIMIT ? OFFSET ?`,
      [...params, pp, offset],
    );

    return {
      items,
      total,
      page: p,
      perPage: pp,
      totalPages: Math.max(1, Math.ceil(total / pp)),
    };
  }

  async getRejectionReport(
    runId: number,
    format: 'csv' | 'xlsx',
    user: AuthUser,
  ): Promise<{ buffer: Buffer; filename: string; mimeType: string; rows: Array<Record<string, unknown>> }> {
    const run = await this.findOne<{
      id: number;
      token: string;
      campaign_id: number;
      uploaded_by: number;
    }>('SELECT id, token, campaign_id, uploaded_by FROM lead_upload_runs WHERE id = ? LIMIT 1', [
      runId,
    ]);
    if (!run) {
      throw new NotFoundException('Upload run not found');
    }

    if (!PRIVILEGED_BULK_ROLES.has(user.role) && Number(run.uploaded_by) !== user.id) {
      throw new ForbiddenException('You are not authorized to download this rejection report');
    }

    const rejections = await this.findMany<{
      row_num: number;
      row_json: string | null;
      reason_json: string | null;
    }>(
      'SELECT row_num, row_json, reason_json FROM lead_upload_rejections WHERE run_id = ? ORDER BY row_num ASC, id ASC',
      [runId],
    );

    const parsedRows = rejections.map((r) => {
      let rowData: Record<string, string> = {};
      let reasonData: { field?: string; reason?: string } = {};
      try {
        rowData = r.row_json ? (JSON.parse(r.row_json) as Record<string, string>) : {};
      } catch {
        rowData = {};
      }
      try {
        reasonData = r.reason_json ? (JSON.parse(r.reason_json) as { field?: string; reason?: string }) : {};
      } catch {
        reasonData = {};
      }
      return {
        row_num: r.row_num,
        field: reasonData.field || '',
        error_reason: reasonData.reason || '',
        ...rowData,
      };
    });

    const headerSet = new Set<string>(['row_num', 'field', 'error_reason']);
    for (const pr of parsedRows) {
      for (const k of Object.keys(pr)) headerSet.add(k);
    }
    const headers = Array.from(headerSet);

    const aoa = [
      headers,
      ...parsedRows.map((pr) =>
        headers.map((h) => neutralizeCsvFormula(String((pr as Record<string, unknown>)[h] ?? ''))),
      ),
    ];

    if (format === 'csv') {
      const csvText = aoa.map((r) => r.map(escapeCsvField).join(',')).join('\r\n');
      return {
        buffer: Buffer.from('\uFEFF' + csvText, 'utf-8'),
        filename: `bulk_rejections_run_${runId}.csv`,
        mimeType: 'text/csv; charset=utf-8',
        rows: parsedRows,
      };
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Rejections');
    const outBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return {
      buffer: outBuf,
      filename: `bulk_rejections_run_${runId}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      rows: parsedRows,
    };
  }
}
