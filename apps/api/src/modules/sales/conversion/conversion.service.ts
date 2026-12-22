import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseRepository, withTransaction } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import type { PoolConnection } from '@dfbridge/database';
import {
  buildClientCodeCandidate,
  buildFallbackClientCode,
  extractDomain,
} from '../sales.constants';

@Injectable()
export class ConversionService extends BaseRepository {
  /**
   * Exact port of generateClientCode() from includes/functions.php (lines 7813-7831).
   */
  async generateClientCode(companyName: string, conn?: PoolConnection): Promise<string> {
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

  /**
   * Exact transactional port of convertSalesLeadToClient() from includes/functions.php (lines 7833-7883).
   */
  async convertToClient(salesLeadId: number, actor: AuthUser) {
    const normRole = normalizeRole(actor.role);
    const allowed =
      actor.permissions.includes('*') ||
      ['admin', 'director', 'manager_director', 'sales_director', 'sales_manager'].includes(normRole);
    if (!allowed) {
      throw new ForbiddenException('Only Sales Manager, Sales Director, or Admin can convert a prospect to a client');
    }

    return withTransaction(async (conn) => {
      const lead = await this.findOne<Record<string, unknown>>(
        'SELECT * FROM sales_leads WHERE id = ? LIMIT 1 FOR UPDATE',
        [salesLeadId],
        conn,
      );
      if (!lead) {
        throw new NotFoundException('Prospect not found');
      }
      if (String(lead.status || '') !== 'Closed Won') {
        throw new BadRequestException('Prospect must be Closed Won before conversion');
      }
      if (lead.client_id && Number(lead.client_id) > 0) {
        const existing = await this.findOne<Record<string, unknown>>(
          'SELECT id, client_code AS clientCode, name FROM clients WHERE id = ? LIMIT 1',
          [Number(lead.client_id)],
          conn,
        );
        return { clientId: Number(lead.client_id), alreadyConverted: true, client: existing };
      }

      const clientName = String(lead.company_name || '').trim();
      const website = String(lead.website || '').trim();
      const websiteDomain = extractDomain(website);

      const dupClients = await this.findMany<Record<string, unknown>>(
        `SELECT id, client_code AS clientCode, name, website, website_domain AS websiteDomain
         FROM clients
         WHERE LOWER(name) = LOWER(?)
            OR (? IS NOT NULL AND website_domain = ?)
         LIMIT 5`,
        [clientName, websiteDomain, websiteDomain],
        conn,
      );
      if (dupClients.length > 0) {
        throw new ConflictException({
          message: 'Duplicate client found. Open the existing client instead of converting.',
          duplicates: dupClients,
        });
      }

      const clientCode = await this.generateClientCode(clientName, conn);
      const industry = String(lead.industry || '').trim() || null;
      const country = String(lead.country || '').trim() || null;
      const notesRaw = String(lead.notes || '').trim();
      const prefix = `Converted from Sales Prospect #${salesLeadId}`;
      const clientNotes = notesRaw ? `${prefix}\n${notesRaw}` : prefix;

      const ins = await this.execute(
        `INSERT INTO clients (client_code, name, website, website_domain, industry, country, notes, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [clientCode, clientName, website || null, websiteDomain, industry, country, clientNotes, actor.id],
        conn,
      );
      const clientId = ins.insertId;

      const contactName = String(lead.contact_name || '').trim();
      const contactEmail = String(lead.contact_email || '').trim();
      const contactPhone = String(lead.contact_phone || '').trim();
      const contactTitle = String(lead.contact_job_title || '').trim();
      if (contactName || contactEmail || contactPhone || contactTitle) {
        const cName = contactName || (clientName ? `${clientName} Contact` : 'Contact');
        await this.execute(
          `INSERT INTO client_contacts (client_id, name, email, phone, title, created_at)
           VALUES (?, ?, ?, ?, ?, NOW())`,
          [clientId, cName, contactEmail || null, contactPhone || null, contactTitle || null],
          conn,
        );
      }

      await this.execute(
        'UPDATE sales_leads SET client_id = ?, updated_by = ?, updated_at = NOW() WHERE id = ?',
        [clientId, actor.id, salesLeadId],
        conn,
      );

      const ownerId = Number(lead.owner_id || 0) || actor.id;
      const managerId = Number(lead.sales_manager_id || 0) > 0 ? Number(lead.sales_manager_id) : null;

      await this.execute(
        `INSERT INTO sales_client_ownership (client_id, owner_id, manager_id, source_sales_lead_id, assigned_at, assigned_by)
         VALUES (?, ?, ?, ?, NOW(), ?)
         ON DUPLICATE KEY UPDATE
           owner_id = VALUES(owner_id),
           manager_id = VALUES(manager_id),
           source_sales_lead_id = VALUES(source_sales_lead_id),
           assigned_at = NOW(),
           assigned_by = VALUES(assigned_by)`,
        [clientId, ownerId, managerId, salesLeadId, actor.id],
        conn,
      );

      await this.execute(
        `INSERT INTO sales_lead_activities (sales_lead_id, status, comment, created_by, created_at)
         VALUES (?, 'Closed Won', ?, ?, NOW())`,
        [salesLeadId, `Converted to client: ${clientCode}`, actor.id],
        conn,
      );

      return { clientId, clientCode, alreadyConverted: false };
    });
  }
}
