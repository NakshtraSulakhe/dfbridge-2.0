import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { BaseRepository } from '@dfbridge/database';
import { normalizeRole } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import { DynamicTableService, normalizeFieldKey } from './dynamic-table.service';

export interface FormFieldSchema {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  visible?: boolean;
  options?: string[];
  duplicate_check?: boolean;
  accepted_duplicates?: number;
}

export interface FormSchema {
  fields: FormFieldSchema[];
  meta?: {
    copied_from?: number;
    copy_nonce?: string;
  };
}

const FORM_MANAGER_ROLES = [
  'admin',
  'director',
  'manager_director',
  'sales_director',
  'sales_manager',
  'operations_director',
  'operations_manager',
];

@Injectable()
export class FormsService extends BaseRepository {
  constructor(private readonly dynamicTableService: DynamicTableService) {
    super();
  }

  private assertCanManageForms(actor: AuthUser) {
    const role = normalizeRole(actor.role);
    if (!actor.permissions.includes('*') && !FORM_MANAGER_ROLES.includes(role)) {
      throw new ForbiddenException('You are not authorized to manage forms');
    }
  }

  validateAndNormalizeSchema(schema: FormSchema): FormSchema {
    const rawFields = Array.isArray(schema?.fields) ? schema.fields : [];
    const seenKeys = new Set<string>();
    const normalizedFields: FormFieldSchema[] = [];

    for (const f of rawFields) {
      const key = normalizeFieldKey(String(f?.key || ''));
      const label = String(f?.label || '').trim();
      if (!key || !label) {
        throw new BadRequestException('Each field must have key and label.');
      }
      if (seenKeys.has(key)) {
        throw new BadRequestException(`Duplicate field key detected: ${key}`);
      }
      seenKeys.add(key);

      const dupCheck = Boolean(f?.duplicate_check);
      const acceptedDups = dupCheck ? Number(f?.accepted_duplicates ?? 1) : undefined;
      if (dupCheck && (!Number.isInteger(acceptedDups) || (acceptedDups ?? 0) < 1)) {
        throw new BadRequestException(`Accepted duplicates must be at least 1 for field: ${label}`);
      }

      const opts = Array.isArray(f?.options)
        ? f.options.map((o) => String(o).trim()).filter(Boolean)
        : undefined;

      normalizedFields.push({
        key,
        label,
        type: String(f?.type || 'text').trim() || 'text',
        required: Boolean(f?.required),
        visible: f?.visible === undefined ? true : Boolean(f.visible),
        ...(opts && opts.length > 0 ? { options: opts } : {}),
        ...(dupCheck ? { duplicate_check: true, accepted_duplicates: acceptedDups } : {}),
      });
    }

    return {
      fields: normalizedFields,
      ...(schema.meta ? { meta: schema.meta } : {}),
    };
  }

  computeFingerprint(schema: FormSchema): string {
    return createHash('sha256').update(JSON.stringify(schema)).digest('hex');
  }

  async listForms(actor: AuthUser) {
    this.assertCanManageForms(actor);
    const rows = await this.findMany<Record<string, unknown>>(
      `SELECT f.id, f.name, f.fingerprint, f.schema_json AS schemaJson, f.created_at AS createdAt,
              u.full_name AS createdByName,
              (SELECT COUNT(*) FROM campaign_forms cf WHERE cf.form_id = f.id) AS assignedCount,
              (SELECT COUNT(*) FROM campaign_forms cf JOIN campaign_details d ON d.campaign_id = cf.campaign_id
               WHERE cf.form_id = f.id AND d.status = 'Live') AS liveCampaignCount
       FROM forms f
       LEFT JOIN users u ON u.id = f.created_by
       ORDER BY f.id DESC`,
    );

    return rows.map((r) => {
      let fieldCount = 0;
      try {
        const parsed = JSON.parse(String(r.schemaJson || '{}'));
        fieldCount = Array.isArray(parsed?.fields) ? parsed.fields.length : 0;
      } catch {
        fieldCount = 0;
      }
      return {
        ...r,
        fieldCount,
        isLiveLocked: Number(r.liveCampaignCount || 0) > 0,
      };
    });
  }

  async getFormById(id: number, actor: AuthUser) {
    this.assertCanManageForms(actor);
    const row = await this.findOne<Record<string, unknown>>(
      'SELECT id, name, fingerprint, schema_json AS schemaJson, created_at AS createdAt FROM forms WHERE id = ? LIMIT 1',
      [id],
    );
    if (!row) throw new NotFoundException('Form not found');

    const assignedCampaigns = await this.findMany<Record<string, unknown>>(
      `SELECT c.id AS campaignId, c.name AS campaignName, d.code AS campaignCode, d.status
       FROM campaign_forms cf
       JOIN campaigns c ON c.id = cf.campaign_id
       JOIN campaign_details d ON d.campaign_id = c.id
       WHERE cf.form_id = ?
       ORDER BY cf.assigned_at DESC`,
      [id],
    );

    const isLiveLocked = assignedCampaigns.some((c) => c.status === 'Live');
    let schema: FormSchema = { fields: [] };
    try {
      schema = JSON.parse(String(row.schemaJson || '{"fields":[]}'));
    } catch {
      schema = { fields: [] };
    }

    return {
      form: {
        id: row.id,
        name: row.name,
        fingerprint: row.fingerprint,
        schema,
        createdAt: row.createdAt,
      },
      assignedCampaigns,
      isLiveLocked,
    };
  }

  async createOrReuseForm(nameRaw: string, rawSchema: FormSchema, actor: AuthUser) {
    this.assertCanManageForms(actor);
    const name = (nameRaw || '').trim();
    if (!name) throw new BadRequestException('Please provide a form name.');

    const normalized = this.validateAndNormalizeSchema(rawSchema);
    const schemaJson = JSON.stringify(normalized);
    const fingerprint = this.computeFingerprint(normalized);

    await this.execute(
      'INSERT IGNORE INTO forms (name, fingerprint, schema_json, created_by) VALUES (?, ?, ?, ?)',
      [name, fingerprint, schemaJson, actor.id],
    );

    const row = await this.findOne<{ id: number }>(
      'SELECT id FROM forms WHERE fingerprint = ? LIMIT 1',
      [fingerprint],
    );
    if (!row) throw new ConflictException('Failed to create or reuse form');
    return { id: row.id, fingerprint, schema: normalized };
  }

  async updateForm(id: number, nameRaw: string, rawSchema: FormSchema, actor: AuthUser) {
    this.assertCanManageForms(actor);
    const current = await this.getFormById(id, actor);
    const name = (nameRaw || '').trim();
    if (!name) throw new BadRequestException('Please provide a form name.');

    const nextSchema = this.validateAndNormalizeSchema(rawSchema);

    if (current.isLiveLocked) {
      const oldFields = current.form.schema.fields || [];
      const newFields = nextSchema.fields || [];
      if (oldFields.length !== newFields.length) {
        throw new ConflictException('Campaign is Live. Form structure cannot change.');
      }
      const oldMap = new Map(oldFields.map((f) => [f.key, f]));
      for (const nf of newFields) {
        const of = oldMap.get(nf.key);
        if (!of) throw new ConflictException('Campaign is Live. Form structure cannot change.');
        if (of.type !== nf.type) throw new ConflictException('Campaign is Live. Field types cannot change.');
        if (Boolean(of.visible ?? true) !== Boolean(nf.visible ?? true)) {
          throw new ConflictException('Campaign is Live. Visibility cannot change.');
        }
        if (Boolean(of.required) !== Boolean(nf.required)) {
          throw new ConflictException('Campaign is Live. Required flags cannot change.');
        }
      }
    }

    const schemaJson = JSON.stringify(nextSchema);
    const fingerprint = this.computeFingerprint(nextSchema);
    const dupFp = await this.findOne<{ id: number }>(
      'SELECT id FROM forms WHERE fingerprint = ? AND id <> ? LIMIT 1',
      [fingerprint, id],
    );
    if (dupFp) {
      throw new ConflictException(`An identical form schema already exists (Form #${dupFp.id}).`);
    }

    await this.execute(
      'UPDATE forms SET name = ?, fingerprint = ?, schema_json = ? WHERE id = ?',
      [name, fingerprint, schemaJson, id],
    );
    return { id, fingerprint, schema: nextSchema };
  }

  async createEditableCopy(id: number, newNameRaw: string | undefined, copyNonce: string | undefined, actor: AuthUser) {
    this.assertCanManageForms(actor);
    const nonce = (copyNonce || '').trim();
    if (!nonce || !/^[A-Za-z0-9_-]{8,64}$/.test(nonce)) {
      throw new BadRequestException('Invalid copy_nonce');
    }

    const current = await this.getFormById(id, actor);
    const newName = (newNameRaw || '').trim() || `${String(current.form.name)} Copy`;
    const copySchema: FormSchema = {
      fields: current.form.schema.fields || [],
      meta: {
        ...(current.form.schema.meta || {}),
        copied_from: id,
        copy_nonce: nonce || randomBytes(8).toString('hex'),
      },
    };
    return this.createOrReuseForm(newName, copySchema, actor);
  }

  /**
   * Port of assignFormToCampaign() + ensureCampaignLeadTable().
   */
  async assignFormToCampaign(campaignId: number, formId: number, actor: AuthUser) {
    this.assertCanManageForms(actor);
    const formDetail = await this.getFormById(formId, actor);
    const camp = await this.findOne<{ id: number }>(
      'SELECT id FROM campaigns WHERE id = ? LIMIT 1',
      [campaignId],
    );
    if (!camp) throw new NotFoundException('Campaign not found');

    await this.execute(
      `INSERT INTO campaign_forms (campaign_id, form_id, assigned_by, assigned_at, created_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP, NOW())
       ON DUPLICATE KEY UPDATE
         form_id = VALUES(form_id),
         assigned_by = VALUES(assigned_by),
         assigned_at = CURRENT_TIMESTAMP`,
      [campaignId, formId, actor.id],
    );

    const ddl = await this.dynamicTableService.ensureCampaignLeadTable(
      campaignId,
      formDetail.form.schema.fields || [],
    );

    return { ok: true, campaignId, formId, ...ddl };
  }
}
