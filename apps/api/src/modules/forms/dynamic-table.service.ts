import { BadRequestException, Injectable } from '@nestjs/common';
import { BaseRepository, getPool } from '@dfbridge/database';

export const RESERVED_LEAD_COLUMNS = new Set([
  'id',
  'campaign_id',
  'campaign_code',
  'client_id',
  'lead_code',
  'created_by',
  'created_at',
  'updated_by',
  'updated_at',
  'qa_status',
  'qa_reviewed_by',
  'qa_reviewed_at',
  'client_delivery_status',
  'lead_status',
  'ip_address',
  'recording_file_path',
  'vendor_id',
  'lead_source',
  'assigned_to_user',
  'agent_id',
  'agent_name',
  'first_name',
  'last_name',
  'job_title',
  'email',
  'phone',
  'linkedin_profile',
  'company_name',
  'company_website',
  'industry',
  'employee_size',
  'country',
  'company_linkedin',
  'lead_comment',
  'software_implementation_timeline',
]);

export function normalizeFieldKey(raw: string): string {
  let s = (raw || '').toLowerCase().trim();
  s = s.replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  if (!s) return '';
  if (/^[0-9]/.test(s)) s = `f_${s}`;
  if (s.length > 64) s = s.slice(0, 64);
  return s;
}

export function assertSafeIdentifier(ident: string, kind: 'table' | 'column'): string {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(ident)) {
    throw new BadRequestException(`Unsafe SQL ${kind} identifier rejected: ${ident}`);
  }
  return ident;
}

@Injectable()
export class DynamicTableService extends BaseRepository {
  async resolveTableName(campaignId: number): Promise<string | null> {
    const row = await this.findOne<{ code: string }>(
      'SELECT code FROM campaign_details WHERE campaign_id = ? LIMIT 1',
      [campaignId],
    );
    const code = (row?.code || '').trim();
    if (!code) return null;
    const safe = code
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase();
    if (!safe) return null;
    let name = `leads_${safe}`;
    if (name.length > 64) name = name.slice(0, 64);
    assertSafeIdentifier(name, 'table');

    const existing = await this.findOne<{ tableName: string }>(
      `SELECT TABLE_NAME AS tableName FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?) LIMIT 1`,
      [name],
    );
    return existing?.tableName || name;
  }

  /**
   * Serialized, strictly additive, idempotent port of ensureCampaignLeadTable().
   * Never drops or renames existing columns or tables.
   */
  async ensureCampaignLeadTable(campaignId: number, fields: Array<{ key?: string }>): Promise<{
    tableName: string;
    addedColumns: string[];
    existingColumnsCount: number;
  }> {
    const tableName = await this.resolveTableName(campaignId);
    if (!tableName) {
      throw new BadRequestException('Campaign code missing; cannot resolve dynamic lead table');
    }
    assertSafeIdentifier(tableName, 'table');

    const pool = getPool();
    const conn = await pool.getConnection();
    const lockName = `df_lead_tbl_${campaignId}`;

    try {
      const [lockRows] = await conn.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      const acquired = Number((lockRows as Array<{ acquired: number }>)[0]?.acquired ?? 0);
      if (acquired !== 1) {
        throw new Error(`Could not acquire DDL lock for campaign ${campaignId}`);
      }

      const [tblCheck] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
        [tableName],
      );
      const exists = Number((tblCheck as Array<{ cnt: number }>)[0]?.cnt ?? 0) > 0;

      if (!exists) {
        await conn.query(`
          CREATE TABLE IF NOT EXISTS \`${tableName}\` (
            id INT NOT NULL PRIMARY KEY,
            campaign_id INT NOT NULL,
            campaign_code VARCHAR(32) NOT NULL,
            client_id INT NULL,
            lead_code VARCHAR(40) NULL,
            created_by INT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_by INT NULL,
            updated_at DATETIME NULL,
            qa_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
            qa_reviewed_by INT NULL,
            qa_reviewed_at DATETIME NULL,
            client_delivery_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
            lead_status VARCHAR(20) NOT NULL DEFAULT 'New',
            ip_address VARCHAR(45) NULL,
            recording_file_path VARCHAR(255) NULL,
            vendor_id INT NULL,
            lead_source VARCHAR(20) NULL,
            assigned_to_user INT NULL,
            agent_id INT NULL,
            agent_name VARCHAR(100) NULL,
            first_name VARCHAR(120) NULL,
            last_name VARCHAR(120) NULL,
            job_title VARCHAR(180) NULL,
            email VARCHAR(255) NULL,
            phone VARCHAR(60) NULL,
            linkedin_profile VARCHAR(255) NULL,
            company_name VARCHAR(255) NULL,
            company_website VARCHAR(255) NULL,
            industry VARCHAR(180) NULL,
            employee_size VARCHAR(60) NULL,
            country VARCHAR(120) NULL,
            company_linkedin VARCHAR(255) NULL,
            lead_comment TEXT NULL,
            software_implementation_timeline VARCHAR(255) NULL,
            INDEX idx_campaign (campaign_id),
            INDEX idx_created_at (created_at),
            INDEX idx_qa (qa_status),
            INDEX idx_delivery (client_delivery_status),
            INDEX idx_email (email)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
      }

      const [colRows] = await conn.query(
        `SELECT COLUMN_NAME AS colName FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?)`,
        [tableName],
      );
      const existingCols = new Set(
        (colRows as Array<{ colName: string }>).map((r) => r.colName.toLowerCase()),
      );

      const addedColumns: string[] = [];
      for (const f of fields) {
        const key = normalizeFieldKey(String(f?.key || ''));
        if (!key || RESERVED_LEAD_COLUMNS.has(key)) continue;
        assertSafeIdentifier(key, 'column');
        if (existingCols.has(key.toLowerCase())) continue;

        try {
          await conn.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${key}\` TEXT NULL`);
          existingCols.add(key.toLowerCase());
          addedColumns.push(key);
        } catch (err: unknown) {
          const errno = (err as { errno?: number })?.errno;
          if (errno === 1060) {
            // Duplicate column race: verify column actually exists before continuing
            const [verifyRows] = await conn.query(
              `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
               WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = LOWER(?) AND LOWER(COLUMN_NAME) = LOWER(?)`,
              [tableName, key],
            );
            if (Number((verifyRows as Array<{ cnt: number }>)[0]?.cnt ?? 0) > 0) {
              existingCols.add(key.toLowerCase());
              continue;
            }
          }
          throw err;
        }
      }

      return {
        tableName,
        addedColumns,
        existingColumnsCount: existingCols.size,
      };
    } finally {
      await conn.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => {});
      conn.release();
    }
  }
}
