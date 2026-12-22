import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '@dfbridge/shared-types';
import { BaseRepository } from '@dfbridge/database';
import * as crypto from 'node:crypto';
import * as fsSync from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export interface DeliveryUploadFileLike {
  fieldname: string;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const DELIVERY_ALLOWED_EXTS = new Set(['csv', 'xls', 'xlsx', 'zip', 'pdf', 'json']);
export const DELIVERY_MAX_BYTES = 50 * 1024 * 1024; // 50 MB

const PRIVILEGED_DELIVERY_UPLOAD_ROLES = new Set([
  'admin',
  'sales_director',
  'sales_manager',
  'director',
  'manager_director',
  'operations_director',
]);

const PRIVILEGED_VIEW_ROLES = new Set([
  ...PRIVILEGED_DELIVERY_UPLOAD_ROLES,
  'operations_manager',
  'qa_director',
  'qa_manager',
]);

const EXT_MIME: Record<string, string> = {
  csv: 'text/csv; charset=utf-8',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
  pdf: 'application/pdf',
  json: 'application/json; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
};

@Injectable()
export class CampaignDeliveryService extends BaseRepository {
  private readonly storageRoot: string;
  private readonly legacyRoot: string;

  constructor() {
    super();
    this.storageRoot = path.resolve(
      process.env.CAMPAIGN_UPLOAD_ROOT ||
        path.resolve(process.cwd(), 'storage', 'campaign_delivery_files'),
    );
    this.legacyRoot = path.resolve(
      process.env.LEGACY_PHP_ROOT ||
        path.resolve(process.cwd(), '..', '..', '..', 'Demandflowbridge-main'),
    );
  }

  private async assertCanViewCampaign(campaignId: number, user: AuthUser) {
    const camp = await this.findOne<{
      id: number;
      name: string;
      client_id: number | null;
      code: string | null;
    }>(
      `SELECT c.id, c.name, cd.client_id, cd.code
       FROM campaigns c
       LEFT JOIN campaign_details cd ON cd.campaign_id = c.id
       WHERE c.id = ? LIMIT 1`,
      [campaignId],
    );
    if (!camp) {
      throw new NotFoundException(`Campaign ${campaignId} not found`);
    }

    if (PRIVILEGED_VIEW_ROLES.has(user.role)) return camp;

    if (user.role === 'client_admin' || user.role === 'client_sdr') {
      if (Number(user.clientId || 0) <= 0 || Number(camp.client_id || 0) !== Number(user.clientId)) {
        throw new ForbiddenException('You cannot access delivery files for another client');
      }
      return camp;
    }

    const assigned = await this.findMany<{ campaign_id: number }>(
      `SELECT campaign_id FROM campaign_user_assignments WHERE user_id = ?
       UNION
       SELECT campaign_id FROM operations_campaign_assignments WHERE user_id = ?
       UNION
       SELECT tc.campaign_id FROM team_campaigns tc
       INNER JOIN team_members tm ON tm.team_id = tc.team_id
       WHERE tm.user_id = ?`,
      [user.id, user.id, user.id],
    ).catch(() => [] as Array<{ campaign_id: number }>);

    if (!assigned.some((r) => Number(r.campaign_id) === campaignId)) {
      throw new ForbiddenException('You are not assigned to this campaign');
    }
    return camp;
  }

  private resolveSafeExistingPath(storedPath: string): string | null {
    const cleaned = (storedPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) return null;

    if (cleaned.startsWith('delivery/')) {
      const abs = path.resolve(this.storageRoot, cleaned);
      if (abs.startsWith(this.storageRoot + path.sep) && fsSync.existsSync(abs)) {
        return abs;
      }
    }
    if (cleaned.startsWith('uploads/')) {
      const abs = path.resolve(this.legacyRoot, cleaned);
      if (abs.startsWith(this.legacyRoot + path.sep) && fsSync.existsSync(abs)) {
        return abs;
      }
    }
    return null;
  }

  async listDeliveryFiles(campaignId: number, user: AuthUser) {
    await this.assertCanViewCampaign(campaignId, user);

    const rows = await this.findMany<{
      id: number;
      campaign_id: number;
      format: string | null;
      notes: string | null;
      file_path: string | null;
      file_type: string | null;
      file_name: string | null;
      uploaded_by: number | null;
      uploader_id: number | null;
      uploader_name: string | null;
      created_at: string | null;
      uploaded_at: string | null;
    }>(
      `SELECT cdf.id, cdf.campaign_id, cdf.format, cdf.notes, cdf.file_path,
              cdf.file_type, cdf.file_name, cdf.uploaded_by, cdf.uploader_id,
              u.full_name AS uploader_name, cdf.created_at, cdf.uploaded_at
       FROM campaign_delivery_files cdf
       LEFT JOIN users u ON u.id = COALESCE(cdf.uploaded_by, cdf.uploader_id)
       WHERE cdf.campaign_id = ?
       ORDER BY COALESCE(cdf.uploaded_at, cdf.created_at) DESC, cdf.id DESC`,
      [campaignId],
    );

    const deliverySummary = await this.findOne<{
      pending: number;
      delivered: number;
      accepted: number;
      rejected: number;
    }>(
      `SELECT
         SUM(CASE WHEN client_delivery_status = 'Pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN client_delivery_status = 'Delivered' THEN 1 ELSE 0 END) AS delivered,
         SUM(CASE WHEN client_delivery_status = 'Accepted' THEN 1 ELSE 0 END) AS accepted,
         SUM(CASE WHEN client_delivery_status = 'Rejected' THEN 1 ELSE 0 END) AS rejected
       FROM leads WHERE campaign_id = ?`,
      [campaignId],
    );

    return {
      can_upload: PRIVILEGED_DELIVERY_UPLOAD_ROLES.has(user.role),
      delivery_summary: {
        pending: Number(deliverySummary?.pending || 0),
        delivered: Number(deliverySummary?.delivered || 0),
        accepted: Number(deliverySummary?.accepted || 0),
        rejected: Number(deliverySummary?.rejected || 0),
      },
      items: rows.map((r) => {
        const resolved = r.file_path ? this.resolveSafeExistingPath(r.file_path) : null;
        return {
          id: r.id,
          campaign_id: r.campaign_id,
          file_name: r.file_name || (r.file_path ? path.basename(r.file_path) : 'delivery_file'),
          file_type: r.file_type || 'Delivery Package',
          format: r.format || null,
          notes: r.notes || '',
          uploader_name: r.uploader_name || 'System',
          created_at: r.uploaded_at || r.created_at,
          exists_on_disk: Boolean(resolved),
          download_url: `/api/v1/campaigns/${campaignId}/delivery-files/${r.id}/download`,
        };
      }),
    };
  }

  async uploadDeliveryFile(
    campaignId: number,
    file: DeliveryUploadFileLike,
    format: string | null,
    notes: string | null,
    user: AuthUser,
    ipAddress?: string | null,
  ) {
    if (!PRIVILEGED_DELIVERY_UPLOAD_ROLES.has(user.role)) {
      throw new ForbiddenException('You do not have permission to upload campaign delivery files');
    }
    const camp = await this.assertCanViewCampaign(campaignId, user);

    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('Delivery file is required');
    }
    if (file.size > DELIVERY_MAX_BYTES) {
      throw new BadRequestException('Delivery file exceeds 50 MB limit');
    }

    const cleanOrig = path.basename(file.originalname || 'delivery');
    const ext = path.extname(cleanOrig).slice(1).toLowerCase();
    if (!ext || !DELIVERY_ALLOWED_EXTS.has(ext)) {
      throw new BadRequestException(
        `Unsupported delivery file extension. Allowed: ${Array.from(DELIVERY_ALLOWED_EXTS).join(', ')}`,
      );
    }

    const safeCode = (camp.code || `CMP_${campaignId}`).replace(/[^A-Za-z0-9_-]/g, '_');
    const rand = crypto.randomBytes(6).toString('hex');
    const storedName = `${safeCode}_deliv_${Date.now()}_${rand}.${ext}`;
    const relPath = `delivery/${campaignId}/${storedName}`;
    const absPath = path.resolve(this.storageRoot, relPath);
    if (!absPath.startsWith(this.storageRoot + path.sep)) {
      throw new BadRequestException('Invalid storage path');
    }

    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, file.buffer);

    try {
      const res = await this.execute(
        `INSERT INTO campaign_delivery_files
         (campaign_id, uploader_id, format, notes, file_path, created_at, file_type, file_name, uploaded_by, uploaded_at)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), 'Delivery Package', ?, ?, UTC_TIMESTAMP())`,
        [
          campaignId,
          user.id,
          format?.trim() || ext.toUpperCase(),
          notes?.trim() || null,
          relPath,
          cleanOrig.slice(0, 180),
          user.id,
        ],
      );

      await this.execute(
        `INSERT INTO dbms_audit_logs
         (entity_type, entity_id, action, field_name, new_value, remarks, user_id, module_source, ip_address, created_at)
         VALUES ('campaign_delivery_file', ?, 'upload_delivery_file', 'file_name', ?, ?, ?, 'm6e_delivery_files', ?, UTC_TIMESTAMP())`,
        [
          res.insertId,
          JSON.stringify({ campaignId, fileName: cleanOrig, format: format || ext.toUpperCase() }),
          `Uploaded delivery file for campaign #${campaignId}`,
          user.id,
          ipAddress || null,
        ],
      ).catch(() => undefined);

      return {
        id: res.insertId,
        campaign_id: campaignId,
        file_name: cleanOrig.slice(0, 180),
        format: format?.trim() || ext.toUpperCase(),
        exists_on_disk: true,
        download_url: `/api/v1/campaigns/${campaignId}/delivery-files/${res.insertId}/download`,
      };
    } catch (err) {
      await fs.unlink(absPath).catch(() => undefined);
      throw err;
    }
  }

  async downloadDeliveryFile(
    campaignId: number,
    fileId: number,
    user: AuthUser,
    ipAddress?: string | null,
  ) {
    await this.assertCanViewCampaign(campaignId, user);

    const row = await this.findOne<{
      id: number;
      campaign_id: number;
      file_path: string | null;
      file_name: string | null;
    }>(
      'SELECT id, campaign_id, file_path, file_name FROM campaign_delivery_files WHERE id = ? AND campaign_id = ? LIMIT 1',
      [fileId, campaignId],
    );
    if (!row || !row.file_path) {
      throw new NotFoundException('Delivery file record not found');
    }

    const absPath = this.resolveSafeExistingPath(row.file_path);
    if (!absPath) {
      throw new NotFoundException('Delivery file is missing on server storage');
    }

    const filename = row.file_name || path.basename(absPath);
    const ext = path.extname(filename).slice(1).toLowerCase();

    await this.execute(
      `INSERT INTO dbms_audit_logs
       (entity_type, entity_id, action, field_name, new_value, remarks, user_id, module_source, ip_address, created_at)
       VALUES ('campaign_delivery_file', ?, 'download_delivery_file', 'file_name', ?, ?, ?, 'm6e_delivery_files', ?, UTC_TIMESTAMP())`,
      [
        fileId,
        JSON.stringify({ campaignId, fileName: filename }),
        `Downloaded delivery file #${fileId}`,
        user.id,
        ipAddress || null,
      ],
    ).catch(() => undefined);

    return {
      absolutePath: absPath,
      filename,
      mimeType: EXT_MIME[ext] || 'application/octet-stream',
    };
  }
}
