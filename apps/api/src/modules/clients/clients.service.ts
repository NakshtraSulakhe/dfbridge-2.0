import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import type { PoolConnection } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import {
  buildClientCodeCandidate,
  buildFallbackClientCode,
  extractDomain,
} from '../sales/sales.constants';

export interface SaveClientInput {
  clientCode: string;
  name: string;
  website?: string;
  industry?: string;
  country?: string;
  tags?: string;
  notes?: string;
}

export interface ContactInput {
  name: string;
  email?: string;
  phone?: string;
  title?: string;
}

export interface CreateClientUserInput {
  username: string;
  fullName: string;
  email: string;
  role: string;
  password?: string;
  isActive?: boolean;
}

export interface BillingProfileInput {
  billingName?: string;
  billingEmail?: string;
  billingPhone?: string;
  billingAddress?: string;
  taxId?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfscSwift?: string;
  bankIban?: string;
  notes?: string;
}

const INTERNAL_CLIENT_MANAGERS = [
  'admin',
  'director',
  'manager_director',
  'sales_director',
  'sales_manager',
];

@Injectable()
export class ClientsService extends BaseRepository {
  private isInternalManager(actor: AuthUser): boolean {
    const role = normalizeRole(actor.role);
    return actor.permissions.includes('*') || INTERNAL_CLIENT_MANAGERS.includes(role);
  }

  private isClientPortalRole(actor: AuthUser): boolean {
    const role = normalizeRole(actor.role);
    return ['client_admin', 'client_sdr'].includes(role) && !this.isInternalManager(actor);
  }

  private assertCanManageInternalClients(actor: AuthUser) {
    if (!this.isInternalManager(actor)) {
      throw new ForbiddenException('Only authorized internal managers or admins can manage clients');
    }
  }

  private assertCanAccessClient(clientId: number, actor: AuthUser) {
    if (this.isInternalManager(actor)) return;
    if (this.isClientPortalRole(actor)) {
      if (!actor.clientId || Number(actor.clientId) !== Number(clientId)) {
        throw new ForbiddenException('Access denied to unrelated client');
      }
      return;
    }
    throw new ForbiddenException('You are not authorized to access client records');
  }

  async generateClientCode(companyName = '', conn?: PoolConnection): Promise<string> {
    for (let i = 0; i < 25; i++) {
      const candidate = buildClientCodeCandidate(companyName);
      const exists = await this.findOne<{ id: number }>(
        'SELECT id FROM clients WHERE client_code = ? LIMIT 1',
        [candidate],
        conn,
      );
      if (!exists) return candidate;
    }
    return buildFallbackClientCode();
  }

  async findDuplicateClients(name: string, website: string, excludeId = 0, actor?: AuthUser) {
    if (actor) {
      this.assertCanManageInternalClients(actor);
    }
    const trimmedName = (name || '').trim();
    const domain = extractDomain(website);
    const conds: string[] = [];
    const params: unknown[] = [];

    if (domain) {
      conds.push('website_domain = ?');
      params.push(domain);
    }
    if (trimmedName) {
      conds.push('name LIKE ?');
      params.push(`%${trimmedName}%`);
    }
    if (conds.length === 0) return [];

    let sql = `SELECT id, client_code AS clientCode, name, website FROM clients WHERE (${conds.join(' OR ')})`;
    if (excludeId > 0) {
      sql += ' AND id <> ?';
      params.push(excludeId);
    }
    sql += ' ORDER BY created_at DESC LIMIT 10';
    return this.findMany<Record<string, unknown>>(sql, params);
  }

  /**
   * Exact port of clients.php directory query (lines 206-238).
   */
  async listClients(actor: AuthUser, q?: string) {
    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (this.isClientPortalRole(actor)) {
      if (!actor.clientId) return { items: [], total: 0 };
      where.push('c.id = ?');
      params.push(actor.clientId);
    } else if (!this.isInternalManager(actor)) {
      throw new ForbiddenException('You are not authorized to view the client directory');
    }

    if (q && q.trim()) {
      const like = `%${q.trim()}%`;
      where.push('(c.client_code LIKE ? OR c.name LIKE ? OR c.website LIKE ? OR c.industry LIKE ?)');
      params.push(like, like, like, like);
    }

    const items = await this.findMany<Record<string, unknown>>(
      `SELECT c.id, c.client_code AS clientCode, c.name, c.website, c.website_domain AS websiteDomain,
              c.industry, c.country, c.notes, c.created_at AS createdAt, c.updated_at AS updatedAt,
              (SELECT GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR ', ')
               FROM client_tags ct JOIN tags t ON t.id = ct.tag_id
               WHERE ct.client_id = c.id) AS tags,
              (SELECT COUNT(*) FROM client_contacts cc WHERE cc.client_id = c.id) AS contactsCount,
              sco.owner_id AS ownerId, sco.manager_id AS managerId,
              sco.source_sales_lead_id AS sourceSalesLeadId,
              sco.assigned_at AS assignedAt, sco.assigned_by AS assignedBy,
              ou.full_name AS ownerName, ou.role AS ownerRole, ou.job_title AS ownerJobTitle,
              mu.full_name AS managerName, mu.role AS managerRole, mu.job_title AS managerJobTitle,
              abu.full_name AS assignedByName,
              (SELECT COUNT(*) FROM campaign_details d WHERE d.client_id = c.id) AS campaignsTotal,
              (SELECT COUNT(*) FROM campaign_details d WHERE d.client_id = c.id AND d.status = 'Live') AS campaignsLive
       FROM clients c
       LEFT JOIN sales_client_ownership sco ON sco.client_id = c.id
       LEFT JOIN users ou ON ou.id = sco.owner_id
       LEFT JOIN users mu ON mu.id = sco.manager_id
       LEFT JOIN users abu ON abu.id = sco.assigned_by
       WHERE ${where.join(' AND ')}
       ORDER BY c.created_at DESC`,
      params,
    );

    return { items, total: items.length };
  }

  async getClientById(id: number, actor: AuthUser) {
    this.assertCanAccessClient(id, actor);

    const client = await this.findOne<Record<string, unknown>>(
      `SELECT c.id, c.client_code AS clientCode, c.name, c.website, c.website_domain AS websiteDomain,
              c.industry, c.country, c.notes, c.created_by AS createdBy,
              c.created_at AS createdAt, c.updated_at AS updatedAt,
              (SELECT GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR ', ')
               FROM client_tags ct JOIN tags t ON t.id = ct.tag_id
               WHERE ct.client_id = c.id) AS tags,
              sco.owner_id AS ownerId, sco.manager_id AS managerId,
              sco.source_sales_lead_id AS sourceSalesLeadId,
              sco.assigned_at AS assignedAt,
              ou.full_name AS ownerName, mu.full_name AS managerName, abu.full_name AS assignedByName
       FROM clients c
       LEFT JOIN sales_client_ownership sco ON sco.client_id = c.id
       LEFT JOIN users ou ON ou.id = sco.owner_id
       LEFT JOIN users mu ON mu.id = sco.manager_id
       LEFT JOIN users abu ON abu.id = sco.assigned_by
       WHERE c.id = ? LIMIT 1`,
      [id],
    );
    if (!client) throw new NotFoundException('Client not found');

    const [contacts, billing, users, campaigns] = await Promise.all([
      this.findMany<Record<string, unknown>>(
        `SELECT id, client_id AS clientId, name, email, phone, title, created_at AS createdAt
         FROM client_contacts WHERE client_id = ? ORDER BY id DESC`,
        [id],
      ),
      this.getBillingProfileInternal(id),
      this.findMany<Record<string, unknown>>(
        `SELECT id, full_name AS fullName, username, email, job_title AS jobTitle,
                role, is_active AS isActive, profile_pic AS profilePic
         FROM users WHERE client_id = ? ORDER BY role, full_name`,
        [id],
      ),
      this.getClientCampaignsInternal(id, String(client.clientCode || '')),
    ]);

    return { client, contacts, billing, users, campaigns };
  }

  async saveClient(id: number | null, input: SaveClientInput, actor: AuthUser) {
    this.assertCanManageInternalClients(actor);

    const clientCode = (input.clientCode || '').trim();
    const name = (input.name || '').trim();
    if (!clientCode || !name) {
      throw new BadRequestException('Client Code and Name are required.');
    }
    const website = (input.website || '').trim();
    const websiteDomain = extractDomain(website);

    return withTransaction(async (conn) => {
      const codeConflict = await this.findOne<{ id: number }>(
        id && id > 0
          ? 'SELECT id FROM clients WHERE client_code = ? AND id <> ? LIMIT 1'
          : 'SELECT id FROM clients WHERE client_code = ? LIMIT 1',
        id && id > 0 ? [clientCode, id] : [clientCode],
        conn,
      );
      if (codeConflict) {
        throw new ConflictException(`Client Code "${clientCode}" already exists.`);
      }

      let clientId = id && id > 0 ? id : 0;
      if (clientId > 0) {
        const existing = await this.findOne<{ id: number }>(
          'SELECT id FROM clients WHERE id = ? LIMIT 1',
          [clientId],
          conn,
        );
        if (!existing) throw new NotFoundException('Client not found');

        await this.execute(
          `UPDATE clients
           SET client_code = ?, name = ?, website = ?, website_domain = ?,
               industry = ?, country = ?, notes = ?, updated_at = NOW()
           WHERE id = ?`,
          [
            clientCode,
            name,
            website || null,
            websiteDomain,
            input.industry?.trim() || null,
            input.country?.trim() || null,
            input.notes?.trim() || null,
            clientId,
          ],
          conn,
        );
      } else {
        const ins = await this.execute(
          `INSERT INTO clients (client_code, name, website, website_domain, industry, country, notes, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            clientCode,
            name,
            website || null,
            websiteDomain,
            input.industry?.trim() || null,
            input.country?.trim() || null,
            input.notes?.trim() || null,
            actor.id,
          ],
          conn,
        );
        clientId = ins.insertId;
      }

      // Sync comma/newline-separated tags -> tags + client_tags
      const rawTags = (input.tags || '')
        .split(/[,\n]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const uniqueTags = Array.from(new Set(rawTags));

      await this.execute('DELETE FROM client_tags WHERE client_id = ?', [clientId], conn);
      for (const tag of uniqueTags) {
        await this.execute('INSERT IGNORE INTO tags (name) VALUES (?)', [tag], conn);
        const tagRow = await this.findOne<{ id: number }>(
          'SELECT id FROM tags WHERE name = ? LIMIT 1',
          [tag],
          conn,
        );
        if (tagRow?.id) {
          await this.execute(
            'INSERT IGNORE INTO client_tags (client_id, tag_id) VALUES (?, ?)',
            [clientId, tagRow.id],
            conn,
          );
        }
      }

      return { id: clientId, clientCode };
    });
  }

  async addContact(clientId: number, input: ContactInput, actor: AuthUser) {
    this.assertCanManageInternalClients(actor);
    const exists = await this.findOne<{ id: number }>('SELECT id FROM clients WHERE id = ? LIMIT 1', [clientId]);
    if (!exists) throw new NotFoundException('Client not found');

    const name = (input.name || '').trim();
    if (!name) throw new BadRequestException('Contact name is required.');

    const res = await this.execute(
      `INSERT INTO client_contacts (client_id, name, email, phone, title, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        clientId,
        name,
        input.email?.trim() || null,
        input.phone?.trim() || null,
        input.title?.trim() || null,
      ],
    );
    return { id: res.insertId };
  }

  async updateContact(clientId: number, contactId: number, input: ContactInput, actor: AuthUser) {
    this.assertCanManageInternalClients(actor);
    const row = await this.findOne<{ id: number }>(
      'SELECT id FROM client_contacts WHERE id = ? AND client_id = ? LIMIT 1',
      [contactId, clientId],
    );
    if (!row) throw new NotFoundException('Contact not found');

    const name = (input.name || '').trim();
    if (!name) throw new BadRequestException('Contact name is required.');

    await this.execute(
      'UPDATE client_contacts SET name = ?, email = ?, phone = ?, title = ? WHERE id = ? AND client_id = ?',
      [
        name,
        input.email?.trim() || null,
        input.phone?.trim() || null,
        input.title?.trim() || null,
        contactId,
        clientId,
      ],
    );
    return { ok: true };
  }

  async getClientUsers(clientId: number, actor: AuthUser, q?: string, page = 1) {
    this.assertCanAccessClient(clientId, actor);
    const pageSize = 10;
    const offset = (Math.max(1, page) - 1) * pageSize;

    const where = ['client_id = ?'];
    const params: unknown[] = [clientId];
    if (q && q.trim()) {
      const like = `%${q.trim()}%`;
      where.push('(full_name LIKE ? OR username LIKE ? OR email LIKE ?)');
      params.push(like, like, like);
    }

    const totalRow = await this.findOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM users WHERE ${where.join(' AND ')}`,
      params,
    );
    const total = Number(totalRow?.cnt ?? 0);

    const items = await this.findMany<Record<string, unknown>>(
      `SELECT id, full_name AS fullName, username, email, job_title AS jobTitle,
              role, is_active AS isActive, profile_pic AS profilePic
       FROM users
       WHERE ${where.join(' AND ')}
       ORDER BY role, full_name
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );

    return {
      items,
      meta: {
        page: Math.max(1, page),
        perPage: pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  /**
   * Exact port of syncClientUserCampaignAssignments() from includes/functions.php (line 11319).
   */
  async syncClientUserCampaignAssignments(
    userId: number,
    clientId: number,
    assignedBy = 0,
    conn?: PoolConnection,
  ): Promise<number> {
    if (userId <= 0 || clientId <= 0) return 0;
    const clientRow = await this.findOne<{ clientCode: string }>(
      'SELECT client_code AS clientCode FROM clients WHERE id = ? LIMIT 1',
      [clientId],
      conn,
    );
    const clientCode = (clientRow?.clientCode || '').trim();
    const campaigns = await this.findMany<{ id: number }>(
      clientCode
        ? `SELECT c.id FROM campaigns c JOIN campaign_details d ON d.campaign_id = c.id
           WHERE d.client_id = ? OR TRIM(COALESCE(d.client_code, '')) = ?`
        : `SELECT c.id FROM campaigns c JOIN campaign_details d ON d.campaign_id = c.id
           WHERE d.client_id = ?`,
      clientCode ? [clientId, clientCode] : [clientId],
      conn,
    );
    let count = 0;
    const assigner = assignedBy > 0 ? assignedBy : userId;
    for (const c of campaigns) {
      const res = await this.execute(
        'INSERT IGNORE INTO campaign_user_assignments (campaign_id, user_id, assigned_by) VALUES (?, ?, ?)',
        [c.id, userId, assigner],
        conn,
      );
      if (res.affectedRows > 0) count++;
    }
    return count;
  }

  async createClientUser(clientId: number, input: CreateClientUserInput, actor: AuthUser) {
    const actorRole = normalizeRole(actor.role);
    if (!this.isInternalManager(actor) && actorRole !== 'client_admin') {
      throw new ForbiddenException('Not authorized to create client portal users');
    }
    if (actorRole === 'client_admin' && Number(actor.clientId) !== Number(clientId)) {
      throw new ForbiddenException('Cannot create users for another client');
    }

    const username = (input.username || '').trim();
    const fullName = (input.fullName || '').trim();
    const email = (input.email || '').trim();
    const role = normalizeRole(input.role || 'client_sdr');

    if (!username || !fullName || !email) {
      throw new BadRequestException('Username, Full Name, and Email are required.');
    }
    if (!['client_admin', 'client_sdr'].includes(role)) {
      throw new BadRequestException('Invalid role for Client user. Must be client_admin or client_sdr.');
    }

    const exists = await this.findOne<{ id: number }>(
      'SELECT id FROM users WHERE username = ? LIMIT 1',
      [username],
    );
    if (exists) throw new ConflictException('Username already exists.');

    const rawPassword = (input.password || '').trim() || Math.random().toString(36).slice(2, 10);
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const isActive = input.isActive === false ? 0 : 1;

    return withTransaction(async (conn) => {
      const res = await this.execute(
        `INSERT INTO users (username, password, full_name, email, role, is_active, client_id, vendor_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, NOW())`,
        [username, passwordHash, fullName, email, role, isActive, clientId],
        conn,
      );
      const newUserId = res.insertId;
      let syncedCampaigns = 0;
      if (newUserId > 0 && role === 'client_sdr') {
        syncedCampaigns = await this.syncClientUserCampaignAssignments(newUserId, clientId, actor.id, conn);
      }
      return { id: newUserId, syncedCampaigns };
    });
  }

  async setClientUserActive(clientId: number, userId: number, isActive: boolean, actor: AuthUser) {
    const actorRole = normalizeRole(actor.role);
    if (!this.isInternalManager(actor) && actorRole !== 'client_admin') {
      throw new ForbiddenException('Not authorized to modify client users');
    }
    if (actorRole === 'client_admin' && Number(actor.clientId) !== Number(clientId)) {
      throw new ForbiddenException('Cannot modify users of another client');
    }

    const target = await this.findOne<{ id: number; clientId: number | null }>(
      'SELECT id, client_id AS clientId FROM users WHERE id = ? LIMIT 1',
      [userId],
    );
    if (!target || Number(target.clientId) !== Number(clientId)) {
      throw new ForbiddenException('Not allowed');
    }

    await this.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);
    return { ok: true, isActive };
  }

  async getClientUserCampaigns(clientId: number, userId: number, actor: AuthUser) {
    this.assertCanAccessClient(clientId, actor);
    const target = await this.findOne<{ id: number; role: string; clientId: number | null }>(
      'SELECT id, role, client_id AS clientId FROM users WHERE id = ? AND client_id = ? LIMIT 1',
      [userId, clientId],
    );
    if (!target) throw new NotFoundException('Client user not found');

    if (normalizeRole(target.role) === 'client_sdr') {
      await this.syncClientUserCampaignAssignments(userId, clientId, actor.id);
    }

    const campaigns = await this.getClientCampaignsInternal(clientId);
    const assignedRows = await this.findMany<{ campaignId: number }>(
      'SELECT campaign_id AS campaignId FROM campaign_user_assignments WHERE user_id = ?',
      [userId],
    );
    return {
      campaigns,
      assignedCampaignIds: assignedRows.map((r) => Number(r.campaignId)),
    };
  }

  async saveClientUserCampaigns(
    clientId: number,
    userId: number,
    campaignIds: number[],
    actor: AuthUser,
  ) {
    const actorRole = normalizeRole(actor.role);
    if (!this.isInternalManager(actor) && actorRole !== 'client_admin') {
      throw new ForbiddenException('Not authorized to assign client user campaigns');
    }
    if (actorRole === 'client_admin' && Number(actor.clientId) !== Number(clientId)) {
      throw new ForbiddenException('Cannot modify another client');
    }

    const allowedCampaigns = await this.getClientCampaignsInternal(clientId);
    const allowedSet = new Set(allowedCampaigns.map((c) => Number(c.id)));
    const validIds = Array.from(new Set(campaignIds.map(Number).filter((cid) => allowedSet.has(cid))));

    return withTransaction(async (conn) => {
      await this.execute('DELETE FROM campaign_user_assignments WHERE user_id = ?', [userId], conn);
      for (const cid of validIds) {
        await this.execute(
          'INSERT IGNORE INTO campaign_user_assignments (campaign_id, user_id, assigned_by) VALUES (?, ?, ?)',
          [cid, userId, actor.id],
          conn,
        );
      }
      return { ok: true, assignedCount: validIds.length };
    });
  }

  /**
   * Exact port of getSalesOwnerForClient() & upsertSalesClientOwnership().
   */
  async updateClientOwnership(
    clientId: number,
    ownerId: number,
    managerId: number | null,
    actor: AuthUser,
  ) {
    this.assertCanManageInternalClients(actor);
    const client = await this.findOne<{ id: number }>('SELECT id FROM clients WHERE id = ? LIMIT 1', [clientId]);
    if (!client) throw new NotFoundException('Client not found');

    const owner = await this.findOne<{ id: number }>('SELECT id FROM users WHERE id = ? LIMIT 1', [ownerId]);
    if (!owner) throw new BadRequestException('Selected owner does not exist');

    if (managerId && managerId > 0) {
      const mgr = await this.findOne<{ id: number }>('SELECT id FROM users WHERE id = ? LIMIT 1', [managerId]);
      if (!mgr) throw new BadRequestException('Selected manager does not exist');
    }

    await this.execute(
      `INSERT INTO sales_client_ownership (client_id, owner_id, manager_id, assigned_at, assigned_by)
       VALUES (?, ?, ?, NOW(), ?)
       ON DUPLICATE KEY UPDATE
         owner_id = VALUES(owner_id),
         manager_id = VALUES(manager_id),
         assigned_at = NOW(),
         assigned_by = VALUES(assigned_by)`,
      [clientId, ownerId, managerId && managerId > 0 ? managerId : null, actor.id],
    );
    return { ok: true };
  }

  private async getBillingProfileInternal(clientId: number) {
    const row = await this.findOne<Record<string, unknown>>(
      `SELECT client_id AS clientId, billing_name AS billingName, billing_email AS billingEmail,
              billing_phone AS billingPhone, billing_address AS billingAddress, tax_id AS taxId,
              bank_name AS bankName, bank_account_name AS bankAccountName,
              bank_account_number AS bankAccountNumber, bank_ifsc_swift AS bankIfscSwift,
              bank_iban AS bankIban, notes, updated_by AS updatedBy, updated_at AS updatedAt
       FROM client_billing_profiles WHERE client_id = ? LIMIT 1`,
      [clientId],
    );
    return row || null;
  }

  async getBillingProfile(clientId: number, actor: AuthUser) {
    this.assertCanAccessClient(clientId, actor);
    const profile = await this.getBillingProfileInternal(clientId);
    const canEdit = this.isInternalManager(actor) || normalizeRole(actor.role) === 'client_admin';
    return { profile, canEdit };
  }

  async upsertBillingProfile(clientId: number, input: BillingProfileInput, actor: AuthUser) {
    this.assertCanAccessClient(clientId, actor);
    const role = normalizeRole(actor.role);
    const canEdit = this.isInternalManager(actor) || role === 'client_admin';
    if (!canEdit) {
      throw new ForbiddenException('Client SDR users have read-only access to billing profiles');
    }

    await this.execute(
      `INSERT INTO client_billing_profiles
       (client_id, billing_name, billing_email, billing_phone, billing_address, tax_id,
        bank_name, bank_account_name, bank_account_number, bank_ifsc_swift, bank_iban, notes,
        updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         billing_name = VALUES(billing_name),
         billing_email = VALUES(billing_email),
         billing_phone = VALUES(billing_phone),
         billing_address = VALUES(billing_address),
         tax_id = VALUES(tax_id),
         bank_name = VALUES(bank_name),
         bank_account_name = VALUES(bank_account_name),
         bank_account_number = VALUES(bank_account_number),
         bank_ifsc_swift = VALUES(bank_ifsc_swift),
         bank_iban = VALUES(bank_iban),
         notes = VALUES(notes),
         updated_by = VALUES(updated_by),
         updated_at = NOW()`,
      [
        clientId,
        input.billingName?.trim() || null,
        input.billingEmail?.trim() || null,
        input.billingPhone?.trim() || null,
        input.billingAddress?.trim() || null,
        input.taxId?.trim() || null,
        input.bankName?.trim() || null,
        input.bankAccountName?.trim() || null,
        input.bankAccountNumber?.trim() || null,
        input.bankIfscSwift?.trim() || null,
        input.bankIban?.trim() || null,
        input.notes?.trim() || null,
        actor.id,
      ],
    );
    return { ok: true };
  }

  private async getClientCampaignsInternal(clientId: number, clientCodeArg?: string) {
    let clientCode = clientCodeArg;
    if (clientCode === undefined) {
      const c = await this.findOne<{ clientCode: string }>(
        'SELECT client_code AS clientCode FROM clients WHERE id = ? LIMIT 1',
        [clientId],
      );
      clientCode = c?.clientCode || '';
    }
    const rows = await this.findMany<{
      id: number;
      name: string;
      campaignCode: string | null;
      clientCode: string | null;
      status: string | null;
      totalLeads: number | null;
      cpl: number | null;
      startDate: string | null;
      endDate: string | null;
    }>(
      clientCode
        ? `SELECT c.id, c.name, d.code AS campaignCode, d.client_code AS clientCode,
                  d.status, d.total_leads AS totalLeads, d.cpl, d.start_date AS startDate, d.end_date AS endDate
           FROM campaigns c
           JOIN campaign_details d ON d.campaign_id = c.id
           WHERE d.client_id = ? OR TRIM(COALESCE(d.client_code, '')) = ?
           ORDER BY c.name ASC`
        : `SELECT c.id, c.name, d.code AS campaignCode, d.client_code AS clientCode,
                  d.status, d.total_leads AS totalLeads, d.cpl, d.start_date AS startDate, d.end_date AS endDate
           FROM campaigns c
           JOIN campaign_details d ON d.campaign_id = c.id
           WHERE d.client_id = ?
           ORDER BY c.name ASC`,
      clientCode ? [clientId, clientCode] : [clientId],
    );

    return rows.map((r) => {
      const cname = String(r.name || '').trim();
      const code = String(r.clientCode || r.campaignCode || '').trim();
      const displayName = cname && code ? `${cname} (${code})` : cname || code;
      return { ...r, displayName };
    });
  }

  async getClientCampaigns(clientId: number, actor: AuthUser) {
    this.assertCanAccessClient(clientId, actor);
    const items = await this.getClientCampaignsInternal(clientId);
    return { items };
  }

  async getClientLeads(clientId: number, actor: AuthUser) {
    this.assertCanAccessClient(clientId, actor);
    const campaigns = await this.getClientCampaignsInternal(clientId);
    if (campaigns.length === 0) return { items: [] };

    const cids = campaigns.map((c) => Number(c.id));
    const inSql = cids.map(() => '?').join(',');
    const items = await this.findMany<Record<string, unknown>>(
      `SELECT l.id, l.campaign_id AS campaignId, c.name AS campaignName,
              l.qa_status AS qaStatus, l.client_delivery_status AS clientDeliveryStatus,
              l.created_at AS createdAt
       FROM leads l
       JOIN campaigns c ON c.id = l.campaign_id
       WHERE l.campaign_id IN (${inSql})
         AND l.client_delivery_status IN ('Delivered', 'Accepted', 'Rejected')
       ORDER BY l.id DESC
       LIMIT 100`,
      cids,
    );
    return { items };
  }

  async getOwnershipCandidates(actor: AuthUser) {
    this.assertCanManageInternalClients(actor);
    return this.findMany<{ id: number; fullName: string; role: string }>(
      `SELECT id, full_name AS fullName, role
       FROM users
       WHERE is_active = 1 AND role IN ('admin', 'director', 'manager_director', 'sales_director', 'sales_manager', 'sdr')
       ORDER BY full_name ASC`,
    );
  }
}
