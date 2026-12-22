import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import type { PoolConnection } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import {
  CAMPAIGN_MANAGER_ROLES,
  CAMPAIGN_STATUSES,
  DELIVERY_FORMATS,
  FINANCIAL_EDIT_ROLES,
  FINANCIAL_VIEW_ROLES,
  CAMPAIGN_TYPES,
  PACING_TYPES,
  CPL_CURRENCIES,
} from './campaigns.constants';

export interface CampaignInput {
  clientId: number;
  name: string;
  status?: string;
  startDate?: string | null;
  endDate?: string | null;
  totalLeads?: number | null;
  pacingType?: string | null;
  pacingCount?: number | null;
  cpc?: number | null;
  cpl?: number | null;
  cplCurrency?: string | null;
  campaignType?: string | null;
  deliveryFormat?: string | null;
  deliveryFormatOther?: string | null;
  targetedCountry?: string[];
  jobTitle?: string | null;
  departments?: string[];
  seniorityLevels?: string[];
  industries?: string[];
  employeeSizes?: string[];
  revenueSizes?: string[];
  instruction?: string | null;
  customFields?: Array<{ label: string; type: string; value: string; options?: string[] }>;
}

@Injectable()
export class CampaignsService extends BaseRepository {
  canViewFinancials(actor: AuthUser): boolean {
    const role = normalizeRole(actor.role);
    return actor.permissions.includes('*') || FINANCIAL_VIEW_ROLES.includes(role);
  }

  canEditFinancials(actor: AuthUser): boolean {
    const role = normalizeRole(actor.role);
    return actor.permissions.includes('*') || FINANCIAL_EDIT_ROLES.includes(role);
  }

  canManageCampaigns(actor: AuthUser): boolean {
    const role = normalizeRole(actor.role);
    return actor.permissions.includes('*') || CAMPAIGN_MANAGER_ROLES.includes(role);
  }

  private assertInternalCampaignAccess(actor: AuthUser) {
    const role = normalizeRole(actor.role);
    if (['client_admin', 'client_sdr', 'vendor_admin', 'vendor_user'].includes(role)) {
      throw new ForbiddenException('External portal roles must use their dedicated portal campaign views');
    }
  }

  private assertCanManage(actor: AuthUser) {
    if (!this.canManageCampaigns(actor)) {
      throw new ForbiddenException('You are not authorized to manage campaigns');
    }
  }

  /**
   * Verifies all 5 Live activation guard conditions:
   * 1. Valid form assigned in campaign_forms
   * 2. Form schema_json parses and passes key/label validation
   * 3. Dynamic leads_<campaign_code> table exists in INFORMATION_SCHEMA.TABLES
   * 4. All required/custom form columns exist in INFORMATION_SCHEMA.COLUMNS
   * 5. Assignment metadata is valid
   */
  private async assertLiveActivationReady(campaignId: number) {
    const assigned = await this.findOne<{ formId: number; schemaJson: string; code: string }>(
      `SELECT cf.form_id AS formId, f.schema_json AS schemaJson, d.code
       FROM campaign_forms cf
       JOIN forms f ON f.id = cf.form_id
       JOIN campaign_details d ON d.campaign_id = cf.campaign_id
       WHERE cf.campaign_id = ? LIMIT 1`,
      [campaignId],
    );
    if (!assigned || !assigned.formId) {
      throw new BadRequestException('Assign a lead form before switching status to Live.');
    }

    let fields: Array<{ key?: string; label?: string; required?: boolean }> = [];
    try {
      const parsed = JSON.parse(String(assigned.schemaJson || '{}'));
      if (!Array.isArray(parsed?.fields) || parsed.fields.length === 0) {
        throw new Error('empty');
      }
      fields = parsed.fields;
    } catch {
      throw new BadRequestException('Assigned form schema is invalid or has no fields.');
    }

    const safeCode = String(assigned.code || '')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase();
    const expectedTable = `leads_${safeCode}`.slice(0, 64);

    const tbl = await this.findOne<{ tableName: string }>(
      `SELECT TABLE_NAME AS tableName FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?) LIMIT 1`,
      [expectedTable],
    );
    if (!tbl?.tableName) {
      throw new BadRequestException(
        `Dynamic lead table ${expectedTable} does not exist. Re-assign the form before switching to Live.`,
      );
    }

    const colRows = await this.findMany<{ colName: string }>(
      `SELECT COLUMN_NAME AS colName FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
      [tbl.tableName],
    );
    const colSet = new Set(colRows.map((c) => c.colName.toLowerCase()));
    for (const f of fields) {
      const normKey = String(f?.key || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
      const colKey = /^[0-9]/.test(normKey) ? `f_${normKey}` : normKey;
      if (colKey && !colSet.has(colKey)) {
        throw new BadRequestException(
          `Dynamic lead table ${tbl.tableName} is missing form column "${colKey}". Re-assign the form before switching to Live.`,
        );
      }
    }
  }

  /**
   * Exact port of generateCampaignCode() from includes/functions.php (lines 10864-10908).
   */
  async generateCampaignCode(clientCodeRaw: string, conn?: PoolConnection): Promise<string> {
    const clientCode = (clientCodeRaw || '').toUpperCase().trim().replace(/[^A-Z0-9]+/g, '');
    if (!clientCode) {
      throw new BadRequestException('Client code is required to generate campaign code');
    }
    const prefix = `TG-${clientCode}-`;
    const rows = await this.findMany<{ code: string }>(
      'SELECT code FROM campaign_details WHERE client_code = ? AND code LIKE ? ORDER BY code DESC LIMIT 2000',
      [clientCode, `${prefix}%`],
      conn,
    );
    let max = 0;
    for (const r of rows) {
      const c = String(r.code || '');
      if (!c.startsWith(prefix)) continue;
      const suffix = c.slice(prefix.length);
      if (!/^\d+$/.test(suffix)) continue;
      const n = Number(suffix);
      if (n > max) max = n;
    }
    let next = max + 1;
    for (let i = 0; i < 20000; i++) {
      const width = Math.max(3, String(next).length);
      const code = `${prefix}${String(next).padStart(width, '0')}`;
      const exists = await this.findOne<{ id: number }>(
        'SELECT campaign_id AS id FROM campaign_details WHERE code = ? LIMIT 1',
        [code],
        conn,
      );
      if (!exists) return code;
      next++;
    }
    throw new BadRequestException('Failed to generate unique campaign code');
  }

  async getCodePreview(clientId: number, actor: AuthUser) {
    this.assertCanManage(actor);
    const client = await this.findOne<{ clientCode: string }>(
      'SELECT client_code AS clientCode FROM clients WHERE id = ? LIMIT 1',
      [clientId],
    );
    if (!client?.clientCode) {
      throw new NotFoundException('Client not found');
    }
    const code = await this.generateCampaignCode(client.clientCode);
    return { code, clientCode: client.clientCode };
  }

  async getFormOptions(actor: AuthUser) {
    this.assertInternalCampaignAccess(actor);
    const showClientName = this.canViewFinancials(actor);
    const clients = await this.findMany<{ id: number; clientCode: string; name: string }>(
      'SELECT id, client_code AS clientCode, name FROM clients ORDER BY client_code, name',
    );
    return {
      clients: clients.map((c) => ({
        id: c.id,
        clientCode: c.clientCode,
        name: showClientName ? c.name : c.clientCode,
      })),
      statuses: CAMPAIGN_STATUSES,
      campaignTypes: CAMPAIGN_TYPES,
      pacingTypes: PACING_TYPES,
      deliveryFormats: DELIVERY_FORMATS,
      cplCurrencies: CPL_CURRENCIES,
      canEditFinancials: this.canEditFinancials(actor),
      canViewFinancials: showClientName,
    };
  }

  async listCampaigns(
    actor: AuthUser,
    query: {
      status?: string;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
      page?: number;
      perPage?: number;
    },
  ) {
    this.assertInternalCampaignAccess(actor);
    const showFinancials = this.canViewFinancials(actor);
    const page = Math.max(1, Number(query.page || 1));
    const perPage = Math.min(100, Math.max(1, Number(query.perPage || 25)));
    const offset = (page - 1) * perPage;

    const baseWhere: string[] = ['1=1'];
    const baseParams: unknown[] = [];

    if (query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)) {
      baseWhere.push('d.start_date >= ?');
      baseParams.push(query.dateFrom);
    }
    if (query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo)) {
      baseWhere.push('d.end_date <= ?');
      baseParams.push(query.dateTo);
    }
    if (query.search && query.search.trim()) {
      const like = `%${query.search.trim()}%`;
      if (showFinancials) {
        baseWhere.push('(c.name LIKE ? OR d.code LIKE ? OR d.client_code LIKE ? OR cl.name LIKE ?)');
        baseParams.push(like, like, like, like);
      } else {
        baseWhere.push('(c.name LIKE ? OR d.code LIKE ? OR d.client_code LIKE ?)');
        baseParams.push(like, like, like);
      }
    }

    const tabRows = await this.findMany<{ status: string; cnt: number }>(
      `SELECT d.status, COUNT(*) AS cnt
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON cl.id = d.client_id
       WHERE ${baseWhere.join(' AND ')}
       GROUP BY d.status`,
      baseParams,
    );

    const tabCounts: Record<string, number> = {
      Draft: 0,
      Active: 0,
      Live: 0,
      Pause: 0,
      Complete: 0,
      All: 0,
    };
    for (const r of tabRows) {
      const cnt = Number(r.cnt || 0);
      tabCounts.All += cnt;
      if (r.status === 'Draft') tabCounts.Draft += cnt;
      else if (r.status === 'Active') tabCounts.Active += cnt;
      else if (r.status === 'Live') tabCounts.Live += cnt;
      else if (r.status === 'Pause' || r.status === 'Paused') tabCounts.Pause += cnt;
      else if (r.status === 'Complete' || r.status === 'Completed') tabCounts.Complete += cnt;
    }

    const listWhere = [...baseWhere];
    const listParams = [...baseParams];
    if (query.status && query.status !== 'All') {
      listWhere.push('d.status = ?');
      listParams.push(query.status);
    }

    const totalRow = await this.findOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON cl.id = d.client_id
       WHERE ${listWhere.join(' AND ')}`,
      listParams,
    );
    const total = Number(totalRow?.cnt ?? 0);

    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT c.id, c.name, c.active, c.created_at AS createdAt, c.updated_at AS updatedAt,
              d.code, d.status, d.start_date AS startDate, d.end_date AS endDate,
              d.total_leads AS totalLeads, d.pacing_type AS pacingType, d.pacing_count AS pacingCount,
              d.cpl, d.cpl_currency AS cplCurrency, d.campaign_type AS campaignType,
              d.client_id AS clientId, d.client_code AS clientCode,
              cl.name AS clientName,
              cf.form_id AS assignedFormId, f.name AS assignedFormName,
              su.full_name AS statusUpdatedByName
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON cl.id = d.client_id
       LEFT JOIN campaign_forms cf ON cf.campaign_id = c.id
       LEFT JOIN forms f ON f.id = cf.form_id
       LEFT JOIN users su ON su.id = d.status_updated_by
       WHERE ${listWhere.join(' AND ')}
       ORDER BY c.id DESC
       LIMIT ${perPage} OFFSET ${offset}`,
      listParams,
    );

    const items = rows.map((r) => ({
      ...r,
      clientName: showFinancials ? r.clientName : null,
      cpl: showFinancials ? r.cpl : null,
      cplCurrency: showFinancials ? r.cplCurrency : null,
    }));

    return {
      items,
      tabCounts,
      canViewFinancials: showFinancials,
      canManageCampaigns: this.canManageCampaigns(actor),
      meta: {
        page,
        perPage,
        total,
        totalPages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async getCampaignById(id: number, actor: AuthUser) {
    this.assertInternalCampaignAccess(actor);
    const showFinancials = this.canViewFinancials(actor);

    const row = await this.findOne<Record<string, unknown>>(
      `SELECT c.id, c.name, c.active, c.owner_id AS ownerId, c.created_by AS createdBy,
              c.created_at AS createdAt, c.updated_at AS updatedAt,
              d.code, d.status, d.start_date AS startDate, d.end_date AS endDate,
              d.total_leads AS totalLeads, d.pacing_type AS pacingType, d.pacing_count AS pacingCount,
              d.cpc, d.cpl, d.cpl_currency AS cplCurrency, d.campaign_type AS campaignType,
              d.delivery_format AS deliveryFormat, d.targeted_country AS targetedCountry,
              d.job_title AS jobTitle, d.departments, d.seniority_levels AS seniorityLevels,
              d.industries, d.employee_sizes AS employeeSizes, d.revenue_sizes AS revenueSizes,
              d.instruction, d.script_path AS scriptPath, d.tal_path AS talPath,
              d.suppression_path AS suppressionPath, d.recording_path AS recordingPath,
              d.custom_fields_json AS customFieldsJson, d.client_id AS clientId, d.client_code AS clientCode,
              cl.name AS clientName,
              cf.form_id AS assignedFormId, f.name AS assignedFormName
       FROM campaigns c
       JOIN campaign_details d ON d.campaign_id = c.id
       LEFT JOIN clients cl ON cl.id = d.client_id
       LEFT JOIN campaign_forms cf ON cf.campaign_id = c.id
       LEFT JOIN forms f ON f.id = cf.form_id
       WHERE c.id = ? LIMIT 1`,
      [id],
    );
    if (!row) throw new NotFoundException('Campaign not found');

    const [notes, additionalFiles, leadStats] = await Promise.all([
      this.findMany<Record<string, unknown>>(
        `SELECT n.id, n.campaign_id AS campaignId, n.note_text AS noteText,
                n.attachment_path AS attachmentPath, n.attachment_name AS attachmentName,
                n.created_at AS createdAt, u.full_name AS createdByName
         FROM campaign_notes n
         LEFT JOIN users u ON u.id = n.user_id
         WHERE n.campaign_id = ?
         ORDER BY n.id DESC`,
        [id],
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT id, file_type AS fileType, file_path AS filePath, file_title AS fileName, created_at AS createdAt
         FROM campaign_additional_files WHERE campaign_id = ? ORDER BY id DESC`,
        [id],
      ),
      this.findOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN qa_status IN ('Pending','Reopened') OR qa_status IS NULL THEN 1 ELSE 0 END) AS pendingQa,
                SUM(CASE WHEN qa_status = 'Qualified' THEN 1 ELSE 0 END) AS approved,
                SUM(CASE WHEN qa_status = 'Disqualified' THEN 1 ELSE 0 END) AS rejected,
                SUM(CASE WHEN client_delivery_status IN ('Delivered','Accepted','Rejected','TBD(To be discussed)','In Progress') THEN 1 ELSE 0 END) AS clientDelivered,
                SUM(CASE WHEN client_delivery_status = 'Accepted' THEN 1 ELSE 0 END) AS clientAccepted
         FROM leads WHERE campaign_id = ?`,
        [id],
      ),
    ]);

    return {
      campaign: {
        ...row,
        clientName: showFinancials ? row.clientName : null,
        cpl: showFinancials ? row.cpl : null,
        cplCurrency: showFinancials ? row.cplCurrency : null,
        cpc: showFinancials ? row.cpc : null,
      },
      notes,
      additionalFiles,
      leadStats: {
        total: Number(leadStats?.total ?? 0),
        pendingQa: Number(leadStats?.pendingQa ?? 0),
        approved: Number(leadStats?.approved ?? 0),
        rejected: Number(leadStats?.rejected ?? 0),
        clientDelivered: Number(leadStats?.clientDelivered ?? 0),
        clientAccepted: Number(leadStats?.clientAccepted ?? 0),
      },
      canViewFinancials: showFinancials,
      canEditFinancials: this.canEditFinancials(actor),
      canManageCampaigns: this.canManageCampaigns(actor),
    };
  }

  async createCampaign(input: CampaignInput, actor: AuthUser) {
    this.assertCanManage(actor);

    const name = (input.name || '').trim();
    if (!name) throw new BadRequestException('Campaign name is required');
    if (!input.clientId || input.clientId <= 0) {
      throw new BadRequestException('Client Code is required');
    }

    const status = (CAMPAIGN_STATUSES as readonly string[]).includes(input.status || '')
      ? input.status!
      : 'Draft';
    if (status === 'Live') {
      throw new BadRequestException('Assign a lead form before switching status to Live.');
    }

    const client = await this.findOne<{ id: number; clientCode: string }>(
      'SELECT id, client_code AS clientCode FROM clients WHERE id = ? LIMIT 1',
      [input.clientId],
    );
    if (!client?.clientCode) {
      throw new BadRequestException('Selected client does not have a valid Client Code');
    }

    const canFin = this.canEditFinancials(actor);
    const cpl = canFin && input.cpl !== undefined && input.cpl !== null ? input.cpl : null;
    const cplCurrency = canFin ? input.cplCurrency || null : null;
    const deliveryFormat =
      input.deliveryFormat === 'Other'
        ? (input.deliveryFormatOther || '').trim() || 'Other'
        : input.deliveryFormat || null;
    const active = ['Active', 'Live'].includes(status) ? 1 : 0;

    return withTransaction(async (conn) => {
      const lockName = `df_camp_code_${client.clientCode.toUpperCase()}`;
      await conn.query('SELECT GET_LOCK(?, 10)', [lockName]);
      try {
        const code = await this.generateCampaignCode(client.clientCode, conn);
        const res = await this.execute(
          'INSERT INTO campaigns (name, active, owner_id, created_by, created_at) VALUES (?, ?, ?, ?, NOW())',
          [name, active, actor.id, actor.id],
          conn,
        );
        const campaignId = res.insertId;

        const toJson = (arr?: string[]) => (arr && arr.length > 0 ? JSON.stringify(arr) : JSON.stringify([]));
        const customJson =
          input.customFields && input.customFields.length > 0
            ? JSON.stringify(input.customFields)
            : null;

        await this.execute(
          `INSERT INTO campaign_details
           (campaign_id, code, client_id, client_code, status, start_date, end_date, total_leads,
            pacing_type, pacing_count, cpc, cpl, cpl_currency, campaign_type, delivery_format,
            targeted_country, job_title, departments, seniority_levels, industries,
            employee_sizes, revenue_sizes, instruction, custom_fields_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            campaignId,
            code,
            client.id,
            client.clientCode,
            status,
            input.startDate || null,
            input.endDate || null,
            input.totalLeads ?? null,
            input.pacingType || null,
            input.pacingCount ?? null,
            canFin ? input.cpc ?? null : null,
            cpl,
            cplCurrency,
            input.campaignType || null,
            deliveryFormat,
            toJson(input.targetedCountry),
            input.jobTitle?.trim() || null,
            toJson(input.departments),
            toJson(input.seniorityLevels),
            toJson(input.industries),
            toJson(input.employeeSizes),
            toJson(input.revenueSizes),
            input.instruction?.trim() || null,
            customJson,
          ],
          conn,
        );

        return { id: campaignId, code };
      } finally {
        await conn.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => {});
      }
    });
  }

  async updateCampaign(id: number, input: Partial<CampaignInput>, actor: AuthUser) {
    this.assertCanManage(actor);

    const existing = await this.findOne<Record<string, unknown>>(
      `SELECT c.id, c.name, d.status, d.cpl, d.cpl_currency AS cplCurrency, d.cpc
       FROM campaigns c JOIN campaign_details d ON d.campaign_id = c.id
       WHERE c.id = ? LIMIT 1`,
      [id],
    );
    if (!existing) throw new NotFoundException('Campaign not found');

    const nextStatus =
      input.status && (CAMPAIGN_STATUSES as readonly string[]).includes(input.status)
        ? input.status
        : String(existing.status || 'Draft');

    if (nextStatus === 'Live' && String(existing.status) !== 'Live') {
      await this.assertLiveActivationReady(id);
    }

    const name = input.name !== undefined ? input.name.trim() : String(existing.name);
    if (!name) throw new BadRequestException('Campaign name is required');

    const active = ['Active', 'Live'].includes(nextStatus) ? 1 : 0;
    const canFin = this.canEditFinancials(actor);
    const deliveryFormat =
      input.deliveryFormat === 'Other'
        ? (input.deliveryFormatOther || '').trim() || 'Other'
        : input.deliveryFormat ?? null;

    await withTransaction(async (conn) => {
      await this.execute(
        'UPDATE campaigns SET name = ?, active = ?, updated_by = ?, updated_at = NOW() WHERE id = ?',
        [name, active, actor.id, id],
        conn,
      );
      await this.execute(
        `UPDATE campaign_details
         SET status = ?, status_updated_by = ?, start_date = ?, end_date = ?, total_leads = ?,
             pacing_type = ?, pacing_count = ?, cpc = ?, cpl = ?, cpl_currency = ?,
             campaign_type = ?, delivery_format = ?, job_title = ?, instruction = ?, updated_at = NOW()
         WHERE campaign_id = ?`,
        [
          nextStatus,
          actor.id,
          input.startDate ?? null,
          input.endDate ?? null,
          input.totalLeads ?? null,
          input.pacingType ?? null,
          input.pacingCount ?? null,
          canFin ? (input.cpc ?? existing.cpc ?? null) : existing.cpc ?? null,
          canFin ? (input.cpl ?? existing.cpl ?? null) : existing.cpl ?? null,
          canFin ? (input.cplCurrency ?? existing.cplCurrency ?? null) : existing.cplCurrency ?? null,
          input.campaignType ?? null,
          deliveryFormat,
          input.jobTitle?.trim() || null,
          input.instruction?.trim() || null,
          id,
        ],
        conn,
      );
    });

    return { ok: true, id, status: nextStatus };
  }

  async setCampaignStatus(id: number, status: string, actor: AuthUser) {
    this.assertCanManage(actor);
    if (!(CAMPAIGN_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException('Invalid status.');
    }

    const current = await this.findOne<{ status: string }>(
      'SELECT status FROM campaign_details WHERE campaign_id = ? LIMIT 1',
      [id],
    );
    if (!current) throw new NotFoundException('Campaign not found.');

    if (status === 'Live' && current.status !== 'Live') {
      await this.assertLiveActivationReady(id);
    }

    const active = ['Active', 'Live'].includes(status) ? 1 : 0;
    await withTransaction(async (conn) => {
      await this.execute(
        'UPDATE campaign_details SET status = ?, status_updated_by = ?, updated_at = NOW() WHERE campaign_id = ?',
        [status, actor.id, id],
        conn,
      );
      await this.execute(
        'UPDATE campaigns SET active = ?, updated_by = ?, updated_at = NOW() WHERE id = ?',
        [active, actor.id, id],
        conn,
      );
    });

    return { ok: true, status, active };
  }

  async addCampaignNote(campaignId: number, noteText: string, actor: AuthUser) {
    this.assertCanManage(actor);
    const text = (noteText || '').trim();
    if (!text) throw new BadRequestException('Note text is required');

    const exists = await this.findOne<{ id: number }>(
      'SELECT id FROM campaigns WHERE id = ? LIMIT 1',
      [campaignId],
    );
    if (!exists) throw new NotFoundException('Campaign not found');

    const res = await this.execute(
      `INSERT INTO campaign_notes (campaign_id, user_id, note_text, created_at)
       VALUES (?, ?, ?, NOW())`,
      [campaignId, actor.id, text],
    );
    return { id: res.insertId };
  }

  // ==================== M5D: Campaign Allocation & Daily Targets ====================

  private assertCanAllocate(actor: AuthUser) {
    const role = normalizeRole(actor.role);
    const allowed = ['admin', 'director', 'manager_director', 'operations_director', 'operations_manager'];
    if (!actor.permissions.includes('*') && !allowed.includes(role)) {
      throw new ForbiddenException('Only Admin or Operations Managers/Directors can allocate campaigns');
    }
  }

  async getAllocation(campaignId: number, actor: AuthUser) {
    this.assertCanAllocate(actor);
    const camp = await this.findOne<{ id: number }>(
      'SELECT id FROM campaigns WHERE id = ? LIMIT 1',
      [campaignId],
    );
    if (!camp) throw new NotFoundException('Campaign not found');

    const [teamRows, userRows, dailyTargets, availableTeams, availableUsers] = await Promise.all([
      this.findMany<{ teamId: number }>(
        'SELECT team_id AS teamId FROM team_campaigns WHERE campaign_id = ?',
        [campaignId],
      ),
      this.findMany<{ userId: number }>(
        'SELECT user_id AS userId FROM operations_campaign_assignments WHERE campaign_id = ?',
        [campaignId],
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT id, DATE_FORMAT(target_date, '%Y-%m-%d') AS targetDate,
                daily_target AS dailyTarget, notes
         FROM campaign_daily_targets
         WHERE campaign_id = ?
         ORDER BY target_date ASC`,
        [campaignId],
      ),
      this.findMany<{ id: number; name: string }>(
        'SELECT id, team_name AS name FROM teams ORDER BY team_name ASC',
      ),
      this.findMany<{ id: number; fullName: string; role: string }>(
        `SELECT id, full_name AS fullName, role
         FROM users
         WHERE is_active = 1
           AND role IN ('operations_director','operations_manager','operations_agent','agent','email_marketing_director','email_marketing_manager','email_marketing_agent','form_filler')
         ORDER BY full_name ASC`,
      ),
    ]);

    return {
      teamIds: teamRows.map((r) => Number(r.teamId)),
      userIds: userRows.map((r) => Number(r.userId)),
      dailyTargets,
      availableTeams,
      availableUsers,
    };
  }

  async saveAllocation(
    campaignId: number,
    teamIds: number[],
    userIds: number[],
    actor: AuthUser,
  ) {
    this.assertCanAllocate(actor);
    const camp = await this.findOne<{ id: number }>(
      'SELECT id FROM campaigns WHERE id = ? LIMIT 1',
      [campaignId],
    );
    if (!camp) throw new NotFoundException('Campaign not found');

    const uniqTeams = Array.from(new Set(teamIds.map(Number).filter((v) => v > 0)));
    const uniqUsers = Array.from(new Set(userIds.map(Number).filter((v) => v > 0)));

    await withTransaction(async (conn) => {
      await this.execute('DELETE FROM team_campaigns WHERE campaign_id = ?', [campaignId], conn);
      for (const tid of uniqTeams) {
        await this.execute(
          'INSERT IGNORE INTO team_campaigns (team_id, campaign_id, assigned_by, assigned_at) VALUES (?, ?, ?, NOW())',
          [tid, campaignId, actor.id],
          conn,
        );
      }

      await this.execute(
        'DELETE FROM operations_campaign_assignments WHERE campaign_id = ?',
        [campaignId],
        conn,
      );
      for (const uid of uniqUsers) {
        await this.execute(
          'INSERT IGNORE INTO operations_campaign_assignments (campaign_id, user_id, assigned_by, assigned_at) VALUES (?, ?, ?, NOW())',
          [campaignId, uid, actor.id],
          conn,
        );
      }
    });

    return { ok: true, teamCount: uniqTeams.length, userCount: uniqUsers.length };
  }

  async saveDailyTargets(
    campaignId: number,
    entries: Array<{ targetDate: string; dailyTarget: number; notes?: string }>,
    actor: AuthUser,
  ) {
    this.assertCanAllocate(actor);
    const camp = await this.findOne<{ id: number }>(
      'SELECT id FROM campaigns WHERE id = ? LIMIT 1',
      [campaignId],
    );
    if (!camp) throw new NotFoundException('Campaign not found');

    await withTransaction(async (conn) => {
      await this.execute('DELETE FROM campaign_daily_targets WHERE campaign_id = ?', [campaignId], conn);
      for (const e of entries) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.targetDate)) continue;
        await this.execute(
          `INSERT INTO campaign_daily_targets (campaign_id, target_date, daily_target, notes, allocated_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
          [campaignId, e.targetDate, Math.max(0, Number(e.dailyTarget || 0)), e.notes?.trim() || null, actor.id],
          conn,
        );
      }
    });

    return { ok: true, count: entries.length };
  }

  // ==================== M5E: Campaign Dashboard ====================

  async getDashboardSummary(actor: AuthUser) {
    this.assertInternalCampaignAccess(actor);
    const showFinancials = this.canViewFinancials(actor);

    const [statusRows, leadTotals, targetRow, recent] = await Promise.all([
      this.findMany<{ status: string; cnt: number }>(
        'SELECT status, COUNT(*) AS cnt FROM campaign_details GROUP BY status',
      ),
      this.findOne<Record<string, unknown>>(
        `SELECT COUNT(*) AS totalLeads,
                SUM(CASE WHEN qa_status = 'Qualified' THEN 1 ELSE 0 END) AS qualifiedLeads,
                SUM(CASE WHEN qa_status = 'Disqualified' THEN 1 ELSE 0 END) AS disqualifiedLeads,
                SUM(CASE WHEN client_delivery_status IN ('Delivered','Accepted','Rejected') THEN 1 ELSE 0 END) AS deliveredLeads
         FROM leads`,
      ),
      this.findOne<{ targetSum: number }>(
        'SELECT COALESCE(SUM(total_leads), 0) AS targetSum FROM campaign_details',
      ),
      this.findMany<Record<string, unknown>>(
        `SELECT c.id, c.name, d.code, d.status, d.campaign_type AS campaignType,
                d.total_leads AS totalLeads, d.client_code AS clientCode,
                cl.name AS clientName
         FROM campaigns c
         JOIN campaign_details d ON d.campaign_id = c.id
         LEFT JOIN clients cl ON cl.id = d.client_id
         ORDER BY c.id DESC
         LIMIT 8`,
      ),
    ]);

    const counts: Record<string, number> = {
      All: 0,
      Draft: 0,
      Active: 0,
      Live: 0,
      Pause: 0,
      Complete: 0,
    };
    for (const r of statusRows) {
      const n = Number(r.cnt || 0);
      counts.All += n;
      if (r.status in counts) counts[r.status] += n;
    }

    return {
      counts,
      totalTargetLeads: Number(targetRow?.targetSum ?? 0),
      leadStats: {
        totalLeads: Number(leadTotals?.totalLeads ?? 0),
        qualifiedLeads: Number(leadTotals?.qualifiedLeads ?? 0),
        disqualifiedLeads: Number(leadTotals?.disqualifiedLeads ?? 0),
        deliveredLeads: Number(leadTotals?.deliveredLeads ?? 0),
      },
      recentCampaigns: recent.map((r) => ({
        ...r,
        clientName: showFinancials ? r.clientName : null,
      })),
    };
  }
}
