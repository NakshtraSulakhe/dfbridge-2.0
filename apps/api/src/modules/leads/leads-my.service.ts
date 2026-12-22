import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import {
  DynamicTableService,
  assertSafeIdentifier,
  normalizeFieldKey,
} from '../forms/dynamic-table.service';
import { extractDomain } from '../sales/sales.constants';
import { LeadStorageService, type UploadedFileLike } from './lead-storage.service';
import {
  type FormFieldSchema,
  valueInAllowedOptions,
} from './leads-entry.service';

export interface MyLeadsQueryDto {
  campaignId?: number;
  search?: string;
  qaStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface ManageLeadsQueryDto extends MyLeadsQueryDto {
  clientCode?: string;
  agentId?: number;
  vendorId?: number;
  clientDeliveryStatus?: string;
}

const GLOBAL_MANAGE_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
]);

const PRIVILEGED_INTERNAL_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'sales_director',
  'sales_manager',
]);

const QA_ROLES = new Set(['qa', 'qa_agent', 'qa_manager', 'qa_director']);

const EDITABLE_STATUSES = new Set(['Pending', 'Rework Needed']);

const ALLOWED_SORT_MAP: Record<string, string> = {
  created_at: 'COALESCE(l.created_at_utc, l.created_at)',
  first_name: 'l.first_name',
  company_name: 'l.company_name',
  campaign_name: 'c.name',
  qa_status: 'l.qa_status',
  lead_id: 'l.lead_id',
};

function normalizeQaStatus(raw?: string | null): string {
  const s = (raw || '').trim();
  if (!s) return 'Pending';
  const lower = s.toLowerCase();
  if (lower === 'pending') return 'Pending';
  if (lower === 'qualified' || lower === 'approved') return 'Qualified';
  if (lower === 'disqualified' || lower === 'rejected') return 'Disqualified';
  if (lower === 'rectified') return 'Rectified';
  if (lower === 'duplicate') return 'Duplicate';
  if (lower === 'rework needed' || lower === 'rework') return 'Rework Needed';
  return s;
}

@Injectable()
export class LeadsMyService extends BaseRepository {
  constructor(
    private readonly dynamicTableService: DynamicTableService,
    private readonly storageService: LeadStorageService,
  ) {
    super();
  }

  private async getLeadRowForAuth(idOrCode: { id?: number; leadCode?: string }) {
    const where = idOrCode.id
      ? 'l.id = ?'
      : 'l.lead_id = ?';
    const param = idOrCode.id ? idOrCode.id : idOrCode.leadCode;

    const row = await this.findOne<{
      id: number;
      lead_id: string;
      campaign_id: number;
      campaign_name: string | null;
      campaign_code: string | null;
      client_id: number | null;
      agent_id: number | null;
      agent_name: string | null;
      vendor_id: number | null;
      created_by: number | null;
      updated_by: number | null;
      first_name: string | null;
      last_name: string | null;
      job_title: string | null;
      email: string | null;
      linkedin_link: string | null;
      contact_phone: string | null;
      industry: string | null;
      company_name: string | null;
      company_size: string | null;
      country: string | null;
      company_website: string | null;
      company_domain: string | null;
      company_linkedin: string | null;
      software_implementation_timeline: string | null;
      lead_comment: string | null;
      recording_path: string | null;
      qa_status: string | null;
      qa_comment: string | null;
      qa_client_comment: string | null;
      qa_reviewed_by: number | null;
      qa_updated_at: string | null;
      client_delivery_status: string | null;
      form_done: string | null;
      lead_source: string | null;
      ip_address: string | null;
      created_at_utc: string | null;
      created_at: string | null;
      updated_at_utc: string | null;
    }>(
      `SELECT l.*,
              COALESCE(c.name, l.campaign_name) AS campaign_name,
              cd.code AS campaign_code,
              COALESCE(cd.client_id, l.client_id) AS client_id
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE ${where}
       LIMIT 1`,
      [param],
    );

    if (!row) {
      throw new NotFoundException('Lead not found');
    }
    return row;
  }

  /**
   * Exact port of legacy canUserAccessLead() from includes/functions.php
   */
  private async assertCanAccessLead(
    user: AuthUser,
    lead: {
      id: number;
      campaign_id: number;
      agent_id: number | null;
      vendor_id: number | null;
      client_id: number | null;
      client_delivery_status: string | null;
    },
  ): Promise<void> {
    const role = user.role;
    if (role === 'admin') return;

    if (role === 'agent' || role === 'operations_agent') {
      if (Number(lead.agent_id || 0) !== user.id) {
        throw new ForbiddenException('You can only access your own leads');
      }
      return;
    }

    if (role === 'vendor_admin' || role === 'vendor_user') {
      const userVendorId = Number(user.vendorId || 0);
      const leadVendorId = Number(lead.vendor_id || 0);
      if (userVendorId <= 0 || leadVendorId !== userVendorId) {
        throw new ForbiddenException('You can only access leads belonging to your vendor');
      }
      if (role === 'vendor_user' && Number(lead.agent_id || 0) !== user.id) {
        throw new ForbiddenException('You can only access your own vendor leads');
      }
      return;
    }

    if (role === 'client_admin' || role === 'client_sdr') {
      const userClientId = Number(user.clientId || 0);
      if (userClientId <= 0 || Number(lead.client_id || 0) !== userClientId) {
        throw new ForbiddenException('Access denied for this client');
      }
      const delivery = (lead.client_delivery_status || 'Pending').trim();
      if (delivery === 'Pending') {
        throw new ForbiddenException('Pending leads are not visible to client portal users');
      }
      return;
    }

    if (QA_ROLES.has(role)) {
      if (role === 'qa_director') return;
      const assigned = await this.findMany<{ campaign_id: number }>(
        `SELECT campaign_id FROM qa_campaign_assignments WHERE user_id = ?
         UNION
         SELECT tc.campaign_id FROM team_campaigns tc
         INNER JOIN team_members tm ON tm.team_id = tc.team_id
         WHERE tm.user_id = ?`,
        [user.id, user.id],
      ).catch(() => [] as Array<{ campaign_id: number }>);
      if (assigned.length > 0 && !assigned.some((r) => Number(r.campaign_id) === lead.campaign_id)) {
        throw new ForbiddenException('You are not assigned to QA this campaign');
      }
      return;
    }

    if (
      role === 'form_filler' ||
      role.startsWith('email_marketing_')
    ) {
      const assigned = await this.findMany<{ campaign_id: number }>(
        `SELECT campaign_id FROM operations_campaign_assignments WHERE user_id = ?
         UNION
         SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?
         UNION
         SELECT tc.campaign_id FROM team_campaigns tc
         INNER JOIN team_members tm ON tm.team_id = tc.team_id
         WHERE tm.user_id = ?`,
        [user.id, user.id, user.id],
      ).catch(() => [] as Array<{ campaign_id: number }>);
      if (!assigned.some((r) => Number(r.campaign_id) === lead.campaign_id)) {
        throw new ForbiddenException('You are not assigned to this campaign');
      }
      return;
    }

    if (!PRIVILEGED_INTERNAL_ROLES.has(role)) {
      throw new ForbiddenException('Access denied');
    }
  }

  private assertCanEditLead(
    user: AuthUser,
    lead: {
      agent_id: number | null;
      vendor_id: number | null;
      qa_status: string | null;
    },
  ): void {
    const role = user.role;
    if (role === 'admin') return;

    if (role === 'client_admin' || role === 'client_sdr') {
      throw new ForbiddenException('Client users cannot edit leads');
    }

    const isVendor = role === 'vendor_admin' || role === 'vendor_user';
    if (isVendor) {
      const userVendorId = Number(user.vendorId || 0);
      if (userVendorId <= 0 || Number(lead.vendor_id || 0) !== userVendorId) {
        throw new ForbiddenException('You can only edit your own vendor leads');
      }
      if (role === 'vendor_user' && Number(lead.agent_id || 0) !== user.id) {
        throw new ForbiddenException('You can only edit your own leads');
      }
    } else if (!PRIVILEGED_INTERNAL_ROLES.has(role)) {
      if (Number(lead.agent_id || 0) !== user.id) {
        throw new ForbiddenException('You can only edit your own leads');
      }
    }

    const normStatus = normalizeQaStatus(lead.qa_status);
    if (!EDITABLE_STATUSES.has(normStatus)) {
      throw new ForbiddenException(
        `Leads with QA status "${normStatus}" are locked and cannot be edited`,
      );
    }
  }

  async listMyLeads(user: AuthUser, query: MyLeadsQueryDto) {
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(500, Math.max(5, Number(query.perPage || 10)));
    const offset = (page - 1) * perPage;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    // Legacy my-leads.php ownership scoping
    const role = user.role;
    if (role !== 'admin') {
      if (role === 'vendor_admin' || role === 'vendor_user') {
        const vendorId = Number(user.vendorId || 0);
        if (vendorId <= 0) {
          return {
            items: [],
            total: 0,
            page,
            perPage,
            totalPages: 1,
            campaigns: [],
          };
        }
        where.push('l.vendor_id = ?');
        params.push(vendorId);
        if (role === 'vendor_user') {
          where.push('l.agent_id = ?');
          params.push(user.id);
        }
      } else {
        where.push('l.agent_id = ?');
        params.push(user.id);
      }
    }

    if (query.campaignId && query.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(query.campaignId);
    }

    if (query.qaStatus && query.qaStatus.trim()) {
      const norm = normalizeQaStatus(query.qaStatus);
      if (norm === 'Pending') {
        where.push("(l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status, '')) = '' OR l.qa_status = 'Pending')");
      } else {
        where.push('l.qa_status = ?');
        params.push(norm);
      }
    }

    const createdExpr = 'COALESCE(l.created_at_utc, l.created_at)';
    if (query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom.trim())) {
      where.push(`${createdExpr} >= ?`);
      params.push(`${query.dateFrom.trim()} 00:00:00`);
    }
    if (query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo.trim())) {
      where.push(`${createdExpr} <= ?`);
      params.push(`${query.dateTo.trim()} 23:59:59`);
    }

    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim()}%`;
      where.push(
        '(l.lead_id LIKE ? OR CAST(l.id AS CHAR) LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company_name LIKE ?)',
      );
      params.push(q, q, q, q, q, q);
    }

    const whereSql = where.join(' AND ');
    const sortCol = ALLOWED_SORT_MAP[query.sortBy || 'created_at'] || ALLOWED_SORT_MAP.created_at;
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    const rows = await this.findMany<{
      id: number;
      lead_id: string;
      campaign_id: number;
      campaign_name: string | null;
      campaign_code: string | null;
      first_name: string | null;
      last_name: string | null;
      job_title: string | null;
      email: string | null;
      contact_phone: string | null;
      company_name: string | null;
      qa_status: string | null;
      qa_comment: string | null;
      qa_client_comment: string | null;
      client_delivery_status: string | null;
      created_at_utc: string | null;
      created_at: string | null;
      recording_count: number;
    }>(
      `SELECT l.id, l.lead_id, l.campaign_id,
              COALESCE(c.name, l.campaign_name) AS campaign_name,
              cd.code AS campaign_code,
              l.first_name, l.last_name, l.job_title, l.email, l.contact_phone,
              l.company_name, l.qa_status, l.qa_comment, l.qa_client_comment,
              l.client_delivery_status, l.created_at_utc, l.created_at,
              (SELECT COUNT(*) FROM lead_files lf WHERE lf.lead_id = l.id AND lf.field_id = 'call_recording') AS recording_count
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    // Campaign filter options scoped to the user's visible leads
    const scopeWhere = where.slice(0, role === 'admin' ? 1 : role === 'vendor_admin' ? 2 : role === 'vendor_user' ? 3 : 2);
    const scopeParams = params.slice(0, scopeWhere.length - 1);
    const campaigns = await this.findMany<{ id: number; name: string; code: string | null }>(
      `SELECT DISTINCT c.id, c.name, cd.code
       FROM leads l
       INNER JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE ${scopeWhere.join(' AND ')}
       ORDER BY c.name ASC`,
      scopeParams,
    );

    const items = rows.map((r) => {
      const qaStatus = normalizeQaStatus(r.qa_status);
      const canEdit = EDITABLE_STATUSES.has(qaStatus) || role === 'admin';
      return {
        id: r.id,
        lead_id: r.lead_id,
        campaign_id: r.campaign_id,
        campaign_name: r.campaign_name || 'N/A',
        campaign_code: r.campaign_code || null,
        first_name: r.first_name || '',
        last_name: r.last_name || '',
        job_title: r.job_title || '',
        email: r.email || '',
        contact_phone: r.contact_phone || '',
        company_name: r.company_name || '',
        qa_status: qaStatus,
        qa_comment: r.qa_comment || '',
        qa_client_comment: r.qa_client_comment || '',
        client_delivery_status: r.client_delivery_status || 'Pending',
        created_at: r.created_at_utc || r.created_at || null,
        recording_count: Number(r.recording_count || 0),
        can_edit: canEdit,
      };
    });

    return {
      items,
      total,
      page,
      perPage,
      totalPages,
      campaigns,
    };
  }

  /**
   * Legacy leads-edit.php global management listing:
   * - admin, director, manager_director, operations_director: all leads across campaigns & clients.
   * - client_admin / client_sdr: scoped to own client_id (+ assigned campaigns for client_sdr).
   * - vendor_admin / vendor_user: scoped to own vendor_id (+ assigned campaigns for vendor_user).
   * - other roles: scoped to own agent_id = user.id.
   */
  async listManageLeads(user: AuthUser, query: ManageLeadsQueryDto) {
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(200, Math.max(5, Number(query.perPage || 25)));
    const offset = (page - 1) * perPage;

    const where: string[] = ['1=1'];
    const params: unknown[] = [];
    const role = user.role;

    const isGlobalRole =
      GLOBAL_MANAGE_ROLES.has(role) && !user.clientId && !user.vendorId;

    if (!isGlobalRole) {
      if (role === 'vendor_admin' || role === 'vendor_user') {
        const vendorId = Number(user.vendorId || 0);
        if (vendorId <= 0) {
          return { items: [], total: 0, page, perPage, totalPages: 1, campaigns: [], scope: 'vendor' };
        }
        where.push('l.vendor_id = ?');
        params.push(vendorId);
        if (role === 'vendor_user') {
          const assigned = await this.findMany<{ campaign_id: number }>(
            'SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?',
            [user.id],
          );
          if (assigned.length === 0) {
            return { items: [], total: 0, page, perPage, totalPages: 1, campaigns: [], scope: 'vendor' };
          }
          where.push(`l.campaign_id IN (${assigned.map(() => '?').join(',')})`);
          params.push(...assigned.map((a) => Number(a.campaign_id)));
        }
      } else if (role === 'client_admin' || role === 'client_sdr') {
        const clientId = Number(user.clientId || 0);
        if (clientId <= 0) {
          return { items: [], total: 0, page, perPage, totalPages: 1, campaigns: [], scope: 'client' };
        }
        where.push('cd.client_id = ?');
        params.push(clientId);
        if (role === 'client_sdr') {
          const assigned = await this.findMany<{ campaign_id: number }>(
            'SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?',
            [user.id],
          );
          if (assigned.length === 0) {
            return { items: [], total: 0, page, perPage, totalPages: 1, campaigns: [], scope: 'client' };
          }
          where.push(`l.campaign_id IN (${assigned.map(() => '?').join(',')})`);
          params.push(...assigned.map((a) => Number(a.campaign_id)));
        }
      } else {
        where.push('l.agent_id = ?');
        params.push(user.id);
      }
    }

    if (query.campaignId && query.campaignId > 0) {
      where.push('l.campaign_id = ?');
      params.push(query.campaignId);
    }
    if (query.clientCode && query.clientCode.trim()) {
      where.push('cl.client_code = ?');
      params.push(query.clientCode.trim());
    }
    if (query.agentId && query.agentId > 0) {
      where.push('l.agent_id = ?');
      params.push(query.agentId);
    }
    if (query.vendorId && query.vendorId > 0) {
      where.push('l.vendor_id = ?');
      params.push(query.vendorId);
    }
    if (query.qaStatus && query.qaStatus.trim()) {
      const norm = normalizeQaStatus(query.qaStatus);
      if (norm === 'Pending') {
        where.push("(l.qa_status IS NULL OR TRIM(COALESCE(l.qa_status, '')) = '' OR l.qa_status = 'Pending')");
      } else {
        where.push('l.qa_status = ?');
        params.push(norm);
      }
    }
    if (query.clientDeliveryStatus && query.clientDeliveryStatus.trim()) {
      where.push('l.client_delivery_status = ?');
      params.push(query.clientDeliveryStatus.trim());
    }

    const createdExpr = 'COALESCE(l.created_at_utc, l.created_at)';
    if (query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom.trim())) {
      where.push(`${createdExpr} >= ?`);
      params.push(`${query.dateFrom.trim()} 00:00:00`);
    }
    if (query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo.trim())) {
      where.push(`${createdExpr} <= ?`);
      params.push(`${query.dateTo.trim()} 23:59:59`);
    }
    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim()}%`;
      where.push(
        '(l.lead_id LIKE ? OR CAST(l.id AS CHAR) LIKE ? OR l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company_name LIKE ?)',
      );
      params.push(q, q, q, q, q, q);
    }

    const whereSql = where.join(' AND ');
    const sortCol = ALLOWED_SORT_MAP[query.sortBy || 'created_at'] || ALLOWED_SORT_MAP.created_at;
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const countRow = await this.findOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    const rows = await this.findMany<Record<string, unknown> & { qa_status: string | null }>(
      `SELECT l.id, l.lead_id, l.campaign_id, c.name AS campaign_name, cd.code AS campaign_code,
              cl.client_code, l.agent_id, l.agent_name, l.vendor_id,
              l.first_name, l.last_name, l.job_title, l.email, l.contact_phone,
              l.company_name, l.country, l.qa_status, l.client_delivery_status,
              COALESCE(l.created_at_utc, l.created_at) AS created_at
       FROM leads l
       LEFT JOIN campaigns c ON c.id = l.campaign_id
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       LEFT JOIN clients cl ON cl.id = cd.client_id
       WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, l.id DESC
       LIMIT ? OFFSET ?`,
      [...params, perPage, offset],
    );

    const campaigns = await this.findMany<{ id: number; name: string; code: string | null }>(
      `SELECT c.id, c.name, cd.code
       FROM campaigns c
       LEFT JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE c.active = 1
       ORDER BY c.name ASC`,
    );

    return {
      items: rows.map((r) => ({
        ...r,
        qa_status: normalizeQaStatus(r.qa_status),
      })),
      total,
      page,
      perPage,
      totalPages,
      campaigns,
      scope: isGlobalRole ? 'global' : 'restricted',
    };
  }

  async getLeadDetails(leadId: number, user: AuthUser) {
    const lead = await this.getLeadRowForAuth({ id: leadId });
    await this.assertCanAccessLead(user, lead);

    // Resolve dynamic lead table safely
    const tableName = await this.dynamicTableService.resolveTableName(lead.campaign_id);
    let dynamicData: Record<string, unknown> | null = null;
    if (tableName) {
      const safeTable = assertSafeIdentifier(tableName, 'table');
      const exists = await this.findOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
        [safeTable],
      );
      if (Number(exists?.cnt || 0) > 0) {
        dynamicData = await this.findOne<Record<string, unknown>>(
          `SELECT * FROM \`${safeTable}\` WHERE id = ? OR lead_code = ? LIMIT 1`,
          [lead.id, lead.lead_id],
        );
      }
    }

    // Resolve assigned form & latest submission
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
      [lead.campaign_id],
    );

    let fields: FormFieldSchema[] = [];
    if (formRow?.schema_json) {
      try {
        const parsed = JSON.parse(formRow.schema_json) as { fields?: FormFieldSchema[] };
        if (Array.isArray(parsed.fields)) {
          fields = parsed.fields.map((f) => ({
            ...f,
            key: normalizeFieldKey(f.key || f.label || ''),
            label: f.label || f.key,
            type: (f.type || 'text').toLowerCase(),
            required: Boolean(f.required),
            visible: f.visible !== false,
          }));
        }
      } catch {
        fields = [];
      }
    }

    const subRow = await this.findOne<{
      id: number;
      form_id: number;
      submitted_by: number | null;
      submitted_at: string | null;
      data_json: string | null;
    }>(
      `SELECT id, form_id, submitted_by, submitted_at, data_json
       FROM form_submissions
       WHERE lead_id = ? AND campaign_id = ?
       ORDER BY id DESC LIMIT 1`,
      [lead.id, lead.campaign_id],
    );

    let submissionData: Record<string, unknown> = {};
    if (subRow?.data_json) {
      try {
        submissionData = JSON.parse(subRow.data_json) as Record<string, unknown>;
      } catch {
        submissionData = {};
      }
    }

    // Attachments & recordings (never expose raw file_path)
    const fileRows = await this.findMany<{
      id: number;
      field_id: string;
      uploaded_at: string | null;
    }>(
      `SELECT id, field_id, uploaded_at
       FROM lead_files
       WHERE lead_id = ?
       ORDER BY uploaded_at ASC, id ASC`,
      [lead.id],
    );

    const files = fileRows.map((f) => ({
      id: f.id,
      field_id: f.field_id,
      is_recording: f.field_id === 'call_recording',
      uploaded_at: f.uploaded_at,
      download_url: `/api/v1/leads/files/${f.id}`,
    }));

    // Activity timeline visibility parity (lead-details.php line 70)
    const canSeeTimeline =
      !user.role.startsWith('client') &&
      (PRIVILEGED_INTERNAL_ROLES.has(user.role) || QA_ROLES.has(user.role));

    const activities = canSeeTimeline
      ? await this.findMany<{
          id: number;
          action: string;
          meta_json: string | null;
          created_at: string | null;
          actor_name: string | null;
          actor_role: string | null;
        }>(
          `SELECT la.id, la.action, la.meta_json, la.created_at,
                  u.full_name AS actor_name, u.role AS actor_role
           FROM lead_activity la
           LEFT JOIN users u ON u.id = la.actor_id
           WHERE la.lead_id = ?
           ORDER BY la.created_at DESC, la.id DESC
           LIMIT 50`,
          [lead.id],
        )
      : [];

    const qaStatus = normalizeQaStatus(lead.qa_status);
    let canEdit = false;
    try {
      this.assertCanEditLead(user, lead);
      canEdit = true;
    } catch {
      canEdit = false;
    }

    return {
      lead: {
        id: lead.id,
        lead_id: lead.lead_id,
        campaign_id: lead.campaign_id,
        campaign_name: lead.campaign_name || 'N/A',
        campaign_code: lead.campaign_code || null,
        agent_id: lead.agent_id,
        agent_name: lead.agent_name || null,
        vendor_id: lead.vendor_id,
        first_name: lead.first_name || '',
        last_name: lead.last_name || '',
        job_title: lead.job_title || '',
        email: lead.email || '',
        contact_phone: lead.contact_phone || '',
        linkedin_link: lead.linkedin_link || '',
        company_name: lead.company_name || '',
        company_size: lead.company_size || '',
        industry: lead.industry || '',
        country: lead.country || '',
        company_website: lead.company_website || '',
        company_domain: lead.company_domain || '',
        company_linkedin: lead.company_linkedin || '',
        software_implementation_timeline: lead.software_implementation_timeline || '',
        lead_comment: lead.lead_comment || '',
        form_done: lead.form_done || 'No',
        qa_status: qaStatus,
        qa_comment: lead.qa_comment || '',
        qa_client_comment: lead.qa_client_comment || '',
        qa_updated_at: lead.qa_updated_at,
        client_delivery_status: lead.client_delivery_status || 'Pending',
        lead_source: lead.lead_source || 'Agent',
        created_at: lead.created_at_utc || lead.created_at,
        updated_at: lead.updated_at_utc,
      },
      can_edit: canEdit,
      form: formRow
        ? {
            form_id: formRow.form_id,
            form_name: formRow.form_name,
            fields,
          }
        : null,
      submission: {
        id: subRow?.id || null,
        submitted_at: subRow?.submitted_at || null,
        data: submissionData,
      },
      dynamic_data: dynamicData,
      files,
      activities: activities.map((a) => ({
        id: a.id,
        action: a.action,
        actor_name: a.actor_name || 'System',
        actor_role: a.actor_role || null,
        created_at: a.created_at,
        meta: (() => {
          try {
            return a.meta_json ? JSON.parse(a.meta_json) : {};
          } catch {
            return {};
          }
        })(),
      })),
    };
  }

  async updateLead(
    leadId: number,
    rawValues: Record<string, unknown>,
    files: UploadedFileLike[],
    deleteFileIds: number[],
    user: AuthUser,
  ) {
    const lead = await this.getLeadRowForAuth({ id: leadId });
    await this.assertCanAccessLead(user, lead);
    this.assertCanEditLead(user, lead);

    // Fetch campaign form schema
    const formRow = await this.findOne<{
      form_id: number;
      schema_json: string;
    }>(
      `SELECT cf.form_id, f.schema_json
       FROM campaign_forms cf
       INNER JOIN forms f ON f.id = cf.form_id
       WHERE cf.campaign_id = ?
       ORDER BY cf.assigned_at DESC, cf.form_id DESC LIMIT 1`,
      [lead.campaign_id],
    );

    let fields: FormFieldSchema[] = [];
    if (formRow?.schema_json) {
      try {
        const parsed = JSON.parse(formRow.schema_json) as { fields?: FormFieldSchema[] };
        if (Array.isArray(parsed.fields)) {
          fields = parsed.fields.map((f) => ({
            ...f,
            key: normalizeFieldKey(f.key || f.label || ''),
            label: f.label || f.key,
            type: (f.type || 'text').toLowerCase(),
            required: Boolean(f.required),
            visible: f.visible !== false,
          }));
        }
      } catch {
        fields = [];
      }
    }

    // Core editable fields (strictly excluding ownership, campaign_id, lead_id, qa_status, form_done)
    const coreEditableKeys = [
      'first_name',
      'last_name',
      'job_title',
      'email',
      'linkedin_link',
      'contact_phone',
      'industry',
      'company_linkedin',
      'company_name',
      'company_website',
      'company_size',
      'country',
      'software_implementation_timeline',
      'lead_comment',
    ] as const;

    const coreUpdates: Record<string, string | null> = {};
    for (const k of coreEditableKeys) {
      if (Object.prototype.hasOwnProperty.call(rawValues, k)) {
        const v = rawValues[k];
        coreUpdates[k] = v === null || v === undefined ? null : String(v).trim();
      }
    }

    // Validate required first_name & last_name if provided/present
    const nextFirst = coreUpdates.first_name !== undefined ? coreUpdates.first_name : lead.first_name;
    const nextLast = coreUpdates.last_name !== undefined ? coreUpdates.last_name : lead.last_name;
    if (!nextFirst?.trim() || !nextLast?.trim()) {
      throw new BadRequestException('First Name and Last Name are required');
    }

    // Derive company_domain if website or email updated
    if (coreUpdates.company_website !== undefined || coreUpdates.email !== undefined) {
      const site = coreUpdates.company_website ?? lead.company_website;
      const email = coreUpdates.email ?? lead.email;
      const fromSite = site ? extractDomain(site) : null;
      const fromEmail = email && email.includes('@') ? email.split('@')[1]?.trim().toLowerCase() : null;
      coreUpdates.company_domain = fromSite || fromEmail || lead.company_domain || null;
    }

    // Validate custom fields & select options against form schema
    const prevSub = await this.findOne<{ data_json: string | null }>(
      `SELECT data_json FROM form_submissions WHERE lead_id = ? AND campaign_id = ? ORDER BY id DESC LIMIT 1`,
      [lead.id, lead.campaign_id],
    );
    let submissionData: Record<string, unknown> = {};
    if (prevSub?.data_json) {
      try {
        submissionData = JSON.parse(prevSub.data_json) as Record<string, unknown>;
      } catch {
        submissionData = {};
      }
    }

    const customUpdates: Record<string, string> = {};
    for (const f of fields) {
      if (f.visible === false || f.type === 'file' || f.type === 'file_upload') continue;
      const rawVal = Object.prototype.hasOwnProperty.call(rawValues, f.key)
        ? String(rawValues[f.key] ?? '').trim()
        : undefined;
      if (rawVal === undefined) continue;

      if (f.required && !rawVal) {
        throw new BadRequestException(`${f.label} is required`);
      }
      if (
        rawVal &&
        (f.type === 'select' || f.type === 'radio') &&
        !valueInAllowedOptions(rawVal, f.options)
      ) {
        throw new BadRequestException(`Invalid value "${rawVal}" for ${f.label}`);
      }
      submissionData[f.key] = rawVal;
      customUpdates[f.key] = rawVal;
    }

    // Validate uploaded files before writing
    const fieldFilesToSave: Array<{ fieldKey: string; file: UploadedFileLike }> = [];
    let newRecording: UploadedFileLike | null = null;
    for (const file of files || []) {
      const fn = (file.fieldname || '').trim();
      if (fn === 'recording' || fn === 'call_recording') {
        this.storageService.validateRecording(file);
        newRecording = file;
        continue;
      }
      const fk = normalizeFieldKey(fn.replace(/^file_/, ''));
      if (!fk) continue;
      this.storageService.validateFieldFile(file, fk);
      fieldFilesToSave.push({ fieldKey: fk, file });
    }

    const newlySavedPaths: string[] = [];
    const oldPathsToDeleteAfterCommit: string[] = [];

    try {
      let newRecordingRelPath: string | null = null;
      if (newRecording) {
        const saved = await this.storageService.saveRecording(newRecording);
        newRecordingRelPath = saved.relativePath;
        newlySavedPaths.push(saved.relativePath);
      }

      const savedFieldFiles: Array<{ fieldKey: string; relativePath: string }> = [];
      for (const item of fieldFilesToSave) {
        const saved = await this.storageService.saveFieldFile(
          lead.lead_id,
          item.fieldKey,
          item.file,
          item.fieldKey,
        );
        newlySavedPaths.push(saved.relativePath);
        savedFieldFiles.push({ fieldKey: item.fieldKey, relativePath: saved.relativePath });
        submissionData[item.fieldKey] = saved.relativePath;
        customUpdates[item.fieldKey] = saved.relativePath;
      }

      const tableName = await this.dynamicTableService.resolveTableName(lead.campaign_id);

      await withTransaction(async (conn) => {
        // 1. Delete requested lead_files belonging strictly to this lead
        for (const fid of deleteFileIds) {
          if (!Number.isInteger(fid) || fid <= 0) continue;
          const fileRow = await this.findOne<{ id: number; file_path: string }>(
            'SELECT id, file_path FROM lead_files WHERE id = ? AND lead_id = ? LIMIT 1',
            [fid, lead.id],
            conn,
          );
          if (fileRow) {
            await this.execute('DELETE FROM lead_files WHERE id = ? AND lead_id = ?', [fid, lead.id], conn);
            oldPathsToDeleteAfterCommit.push(fileRow.file_path);
          }
        }

        // 2. Update core leads row
        const setClauses: string[] = [
          'updated_by = ?',
          'updated_at_utc = UTC_TIMESTAMP()',
          "updated_at_source = 'agent_edit_utc'",
        ];
        const setParams: unknown[] = [user.id];

        for (const [k, v] of Object.entries(coreUpdates)) {
          setClauses.push(`\`${assertSafeIdentifier(k, 'column')}\` = ?`);
          setParams.push(v === '' ? null : v);
        }
        if (newRecordingRelPath) {
          setClauses.push('recording_path = ?');
          setParams.push(newRecordingRelPath);
        }

        await this.execute(
          `UPDATE leads SET ${setClauses.join(', ')} WHERE id = ?`,
          [...setParams, lead.id],
          conn,
        );

        // 3. Save form_submissions snapshot if form exists
        if (formRow?.form_id && Object.keys(submissionData).length > 0) {
          await this.execute(
            `INSERT INTO form_submissions (form_id, campaign_id, lead_id, submitted_by, submitted_at, data_json)
             VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?)`,
            [formRow.form_id, lead.campaign_id, lead.id, user.id, JSON.stringify(submissionData)],
            conn,
          );
        }

        // 4. Sync dynamic leads_<campaign_code> table
        if (tableName) {
          const safeTable = assertSafeIdentifier(tableName, 'table');
          const dynColsRows = await this.findMany<{ col: string }>(
            `SELECT COLUMN_NAME AS col FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
            [safeTable],
            conn,
          );
          const existingCols = new Set(dynColsRows.map((c) => c.col.toLowerCase()));
          if (existingCols.size > 0) {
            const dynUpdates: Record<string, unknown> = {
              updated_by: user.id,
            };
            const coreToDyn: Record<string, string> = {
              first_name: 'first_name',
              last_name: 'last_name',
              job_title: 'job_title',
              email: 'email',
              contact_phone: 'phone',
              linkedin_link: 'linkedin_profile',
              company_name: 'company_name',
              company_website: 'company_website',
              industry: 'industry',
              company_size: 'employee_size',
              country: 'country',
              company_linkedin: 'company_linkedin',
              lead_comment: 'lead_comment',
              software_implementation_timeline: 'software_implementation_timeline',
            };
            for (const [ck, dk] of Object.entries(coreToDyn)) {
              if (ck in coreUpdates && existingCols.has(dk)) {
                dynUpdates[dk] = coreUpdates[ck] === '' ? null : coreUpdates[ck];
              }
            }
            if (newRecordingRelPath && existingCols.has('recording_file_path')) {
              dynUpdates.recording_file_path = newRecordingRelPath;
            }
            for (const [fk, fv] of Object.entries(customUpdates)) {
              if (existingCols.has(fk.toLowerCase()) && !(fk in dynUpdates)) {
                dynUpdates[fk] = fv === '' ? null : fv;
              }
            }

            const dynSet: string[] = [];
            const dynParams: unknown[] = [];
            for (const [col, val] of Object.entries(dynUpdates)) {
              if (existingCols.has(col.toLowerCase())) {
                dynSet.push(`\`${assertSafeIdentifier(col, 'column')}\` = ?`);
                dynParams.push(val);
              }
            }
            if (existingCols.has('updated_at')) {
              dynSet.push('updated_at = UTC_TIMESTAMP()');
            }
            if (dynSet.length > 0) {
              await this.execute(
                `UPDATE \`${safeTable}\` SET ${dynSet.join(', ')} WHERE id = ? OR lead_code = ?`,
                [...dynParams, lead.id, lead.lead_id],
                conn,
              );
            }
          }
        }

        // 5. Insert new lead_files rows
        if (newRecordingRelPath) {
          await this.execute(
            `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
             VALUES (?, 'call_recording', ?, UTC_TIMESTAMP())`,
            [lead.id, newRecordingRelPath],
            conn,
          );
        }
        for (const ff of savedFieldFiles) {
          await this.execute(
            `INSERT INTO lead_files (lead_id, field_id, file_path, uploaded_at)
             VALUES (?, ?, ?, UTC_TIMESTAMP())`,
            [lead.id, ff.fieldKey, ff.relativePath],
            conn,
          );
        }

        // 6. Log activity
        await this.execute(
          `INSERT INTO lead_activity (lead_id, actor_id, action, meta_json, created_at)
           VALUES (?, ?, 'lead_updated', ?, UTC_TIMESTAMP())`,
          [
            lead.id,
            user.id,
            JSON.stringify({
              fields: [...Object.keys(coreUpdates), ...Object.keys(customUpdates)],
              files_added: savedFieldFiles.length + (newRecordingRelPath ? 1 : 0),
              files_deleted: deleteFileIds.length,
            }),
          ],
          conn,
        );
      });

      // Clean up deleted files only after DB commit succeeded
      await this.storageService.deleteFiles(oldPathsToDeleteAfterCommit);
      return this.getLeadDetails(lead.id, user);
    } catch (err) {
      await this.storageService.deleteFiles(newlySavedPaths);
      throw err;
    }
  }
}
