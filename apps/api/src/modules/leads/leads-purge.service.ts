import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { BaseRepository, getPool, withTransaction } from '@dfbridge/database';
import { normalizeRole, roleHasPermission } from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';
import {
  DynamicTableService,
  assertSafeIdentifier,
} from '../forms/dynamic-table.service';
import { LeadStorageService } from './lead-storage.service';

export const SINGLE_DELETE_ALLOWED_ROLES = new Set([
  'admin',
  'director',
  'manager_director',
  'operations_director',
]);

export interface FileCleanupReport {
  requested: boolean;
  deleted: string[];
  skipped: Array<{ path: string; reason: string }>;
  failed: Array<{ path: string; error: string }>;
}

export interface SingleLeadDeleteResult {
  operationId: string;
  leadId: number;
  leadRef: string;
  status: 'completed' | 'completed_with_file_warnings';
  deletedCounts: {
    lead_activity: number;
    lead_files: number;
    form_submissions: number;
    dynamic_table_rows: number;
    leads: number;
  };
  retainedCounts: {
    qa_audit_logs: number;
    call_transcripts: number;
    call_qa_analysis: number;
  };
  fileCleanup: FileCleanupReport;
}

@Injectable()
export class LeadsPurgeService extends BaseRepository {
  private auditTableEnsured = false;

  constructor(
    private readonly dynamicTableService: DynamicTableService,
    private readonly leadStorageService: LeadStorageService,
  ) {
    super();
  }

  async ensureAuditTable(): Promise<void> {
    if (this.auditTableEnsured) return;
    await this.execute(
      `CREATE TABLE IF NOT EXISTS lead_deletion_audit (
        id INT AUTO_INCREMENT PRIMARY KEY,
        operation_id VARCHAR(64) NOT NULL UNIQUE,
        operation_type ENUM('single_delete', 'global_purge') NOT NULL,
        lead_id INT NULL,
        lead_ref VARCHAR(64) NULL,
        campaign_id INT NULL,
        campaign_code VARCHAR(64) NULL,
        actor_id INT NOT NULL,
        actor_role VARCHAR(64) NOT NULL,
        reason VARCHAR(500) NOT NULL,
        status ENUM('pending', 'completed', 'completed_with_file_warnings', 'failed') NOT NULL DEFAULT 'pending',
        pre_counts_json JSON NULL,
        post_counts_json JSON NULL,
        retained_counts_json JSON NULL,
        dynamic_tables_json JSON NULL,
        file_cleanup_json JSON NULL,
        error_message VARCHAR(500) NULL,
        ip_address VARCHAR(64) NULL,
        started_at DATETIME NOT NULL,
        completed_at DATETIME NULL,
        INDEX idx_lda_type_status (operation_type, status),
        INDEX idx_lda_lead_id (lead_id),
        INDEX idx_lda_actor (actor_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    this.auditTableEnsured = true;
  }

  canDeleteLeadForUser(user: AuthUser): boolean {
    const normalized = normalizeRole(user.role);
    if (!normalized) return false;
    if (user.clientId || user.vendorId) return false;
    return SINGLE_DELETE_ALLOWED_ROLES.has(normalized);
  }

  assertCanDeleteLead(user: AuthUser): void {
    if (!this.canDeleteLeadForUser(user)) {
      throw new ForbiddenException(
        'Only admin, director, manager_director, or operations_director can delete leads',
      );
    }
  }

  /**
   * Resolves candidate relative paths strictly inside 2.0's LeadStorageService root.
   * Rejects path traversal, symlinks escaping root, and any legacy PHP uploads path.
   */
  async cleanupStorageFiles(
    relativePaths: string[],
    enabled: boolean,
  ): Promise<FileCleanupReport> {
    const unique = Array.from(
      new Set(relativePaths.map((p) => String(p || '').trim()).filter(Boolean)),
    );
    const report: FileCleanupReport = {
      requested: enabled,
      deleted: [],
      skipped: [],
      failed: [],
    };
    if (!enabled || unique.length === 0) {
      for (const p of unique) {
        report.skipped.push({ path: p, reason: 'delete_files_disabled' });
      }
      return report;
    }

    const storageRootRaw = this.leadStorageService.getRootDir();
    let storageRootReal: string;
    try {
      storageRootReal = await fs.realpath(storageRootRaw);
    } catch {
      storageRootReal = path.resolve(storageRootRaw);
    }

    for (const rel of unique) {
      const normalized = rel.replace(/\\/g, '/').replace(/\0/g, '').replace(/^\/+/, '');
      if (
        !normalized ||
        normalized.includes('..') ||
        path.isAbsolute(rel) ||
        normalized.toLowerCase().startsWith('uploads/') ||
        normalized.toLowerCase().includes('demandflowbridge-main')
      ) {
        report.skipped.push({
          path: rel,
          reason: 'unsafe_or_legacy_storage_path_protected',
        });
        continue;
      }

      const candidate = path.resolve(storageRootRaw, normalized);
      if (!candidate.startsWith(path.resolve(storageRootRaw) + path.sep)) {
        report.skipped.push({ path: rel, reason: 'escapes_storage_root' });
        continue;
      }

      try {
        const lstat = await fs.lstat(candidate);
        if (lstat.isSymbolicLink()) {
          const targetReal = await fs.realpath(candidate);
          if (!targetReal.startsWith(storageRootReal + path.sep)) {
            report.skipped.push({ path: rel, reason: 'symlink_escapes_storage_root' });
            continue;
          }
        }
        const realFile = await fs.realpath(candidate);
        if (!realFile.startsWith(storageRootReal + path.sep)) {
          report.skipped.push({ path: rel, reason: 'realpath_escapes_storage_root' });
          continue;
        }
        if (!lstat.isFile()) {
          report.skipped.push({ path: rel, reason: 'not_a_regular_file' });
          continue;
        }
        await fs.unlink(realFile);
        report.deleted.push(normalized);
      } catch (err: any) {
        if (err?.code === 'ENOENT') {
          report.skipped.push({ path: rel, reason: 'file_not_found_on_disk' });
        } else {
          report.failed.push({
            path: rel,
            error: err instanceof Error ? err.message : 'Unlink failed',
          });
        }
      }
    }

    return report;
  }

  private async writeDbmsAudit(params: {
    entityType: string;
    entityId: number;
    action: string;
    remarks: string;
    userId: number;
    ipAddress?: string | null;
  }): Promise<void> {
    await this.execute(
      `INSERT INTO dbms_audit_logs
       (entity_type, entity_id, action, field_name, old_value, new_value, remarks, user_id, module_source, ip_address)
       VALUES (?, ?, ?, NULL, NULL, NULL, ?, ?, 'm6f_lead_purge', ?)`,
      [
        params.entityType,
        params.entityId,
        params.action,
        params.remarks.slice(0, 500),
        params.userId,
        params.ipAddress ?? null,
      ],
    ).catch(() => undefined);
  }

  async deleteSingleLead(
    leadId: number,
    input: {
      confirmText: string;
      reason: string;
      deleteFiles?: boolean;
      injectFailureStage?: string;
    },
    user: AuthUser,
    ipAddress?: string | null,
  ): Promise<SingleLeadDeleteResult> {
    this.assertCanDeleteLead(user);
    await this.ensureAuditTable();

    if (!Number.isInteger(leadId) || leadId <= 0) {
      throw new BadRequestException('Invalid lead ID');
    }

    const confirm = String(input.confirmText || '').trim().toUpperCase();
    if (confirm !== 'DELETE') {
      throw new BadRequestException('Type DELETE to confirm lead deletion.');
    }

    const reason = String(input.reason || '').trim();
    if (reason.length < 3) {
      throw new BadRequestException('A deletion reason (at least 3 characters) is required.');
    }

    const lead = await this.findOne<{
      id: number;
      lead_id: string;
      campaign_id: number | null;
      recording_path: string | null;
      campaign_code: string | null;
    }>(
      `SELECT l.id, l.lead_id, l.campaign_id, l.recording_path, cd.code AS campaign_code
       FROM leads l
       LEFT JOIN campaign_details cd ON cd.campaign_id = l.campaign_id
       WHERE l.id = ?
       LIMIT 1`,
      [leadId],
    );
    if (!lead) {
      throw new NotFoundException(`Lead #${leadId} not found`);
    }

    const fileRows = await this.findMany<{ id: number; file_path: string | null }>(
      'SELECT id, file_path FROM lead_files WHERE lead_id = ?',
      [leadId],
    );
    const recordingIds = fileRows.map((f) => Number(f.id)).filter((id) => id > 0);
    const candidatePaths: string[] = [];
    if (lead.recording_path) candidatePaths.push(lead.recording_path);
    for (const f of fileRows) {
      if (f.file_path) candidatePaths.push(f.file_path);
    }

    const qaRow = await this.findOne<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM qa_audit_logs WHERE lead_id = ?',
      [leadId],
    );
    let transcriptCount = 0;
    let qaAnalysisCount = 0;
    if (recordingIds.length > 0) {
      const ph = recordingIds.map(() => '?').join(',');
      const tRow = await this.findOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM call_transcripts WHERE recording_id IN (${ph})`,
        recordingIds,
      );
      const aRow = await this.findOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM call_qa_analysis WHERE recording_id IN (${ph})`,
        recordingIds,
      );
      transcriptCount = Number(tRow?.cnt ?? 0);
      qaAnalysisCount = Number(aRow?.cnt ?? 0);
    }

    const retainedCounts = {
      qa_audit_logs: Number(qaRow?.cnt ?? 0),
      call_transcripts: transcriptCount,
      call_qa_analysis: qaAnalysisCount,
    };

    const operationId = `del_${crypto.randomUUID()}`;
    const normRole = normalizeRole(user.role) || user.role;

    await this.execute(
      `INSERT INTO lead_deletion_audit
       (operation_id, operation_type, lead_id, lead_ref, campaign_id, campaign_code, actor_id, actor_role, reason, status, retained_counts_json, ip_address, started_at)
       VALUES (?, 'single_delete', ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, UTC_TIMESTAMP())`,
      [
        operationId,
        leadId,
        lead.lead_id,
        lead.campaign_id,
        lead.campaign_code,
        user.id,
        normRole,
        reason.slice(0, 500),
        JSON.stringify(retainedCounts),
        ipAddress ?? null,
      ],
    );

    const dynamicTable =
      lead.campaign_id && lead.campaign_id > 0
        ? await this.dynamicTableService.resolveTableName(Number(lead.campaign_id))
        : null;

    let deletedCounts = {
      lead_activity: 0,
      lead_files: 0,
      form_submissions: 0,
      dynamic_table_rows: 0,
      leads: 0,
    };

    try {
      deletedCounts = await withTransaction(async (conn) => {
        const [rAct] = await conn.execute<any>('DELETE FROM lead_activity WHERE lead_id = ?', [
          leadId,
        ]);
        const [rFiles] = await conn.execute<any>('DELETE FROM lead_files WHERE lead_id = ?', [
          leadId,
        ]);
        const [rSubs] = await conn.execute<any>(
          'DELETE FROM form_submissions WHERE lead_id = ?',
          [leadId],
        );

        let dynDeleted = 0;
        if (dynamicTable) {
          const [tblRows] = await conn.query<Array<{ cnt: number } & any>>(
            `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
            [dynamicTable],
          );
          if (Number(tblRows[0]?.cnt ?? 0) > 0) {
            const [rDyn] = await conn.execute<any>(
              `DELETE FROM \`${dynamicTable}\` WHERE id = ? LIMIT 1`,
              [leadId],
            );
            dynDeleted = Number(rDyn.affectedRows ?? 0);
          }
        }

        if (input.injectFailureStage === 'before_lead_delete') {
          throw new Error('Injected failure before core lead delete');
        }

        const [rLead] = await conn.execute<any>('DELETE FROM leads WHERE id = ? LIMIT 1', [
          leadId,
        ]);

        return {
          lead_activity: Number(rAct.affectedRows ?? 0),
          lead_files: Number(rFiles.affectedRows ?? 0),
          form_submissions: Number(rSubs.affectedRows ?? 0),
          dynamic_table_rows: dynDeleted,
          leads: Number(rLead.affectedRows ?? 0),
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Single-lead delete failed';
      await this.execute(
        `UPDATE lead_deletion_audit
         SET status = 'failed', error_message = ?, completed_at = UTC_TIMESTAMP()
         WHERE operation_id = ?`,
        [msg.slice(0, 500), operationId],
      ).catch(() => undefined);
      await this.writeDbmsAudit({
        entityType: 'lead',
        entityId: leadId,
        action: 'single_lead_delete_failed',
        remarks: `op=${operationId} ref=${lead.lead_id} err=${msg}`,
        userId: user.id,
        ipAddress,
      });
      throw err;
    }

    const fileCleanup = await this.cleanupStorageFiles(
      candidatePaths,
      Boolean(input.deleteFiles),
    );
    const finalStatus: 'completed' | 'completed_with_file_warnings' =
      fileCleanup.failed.length > 0 ? 'completed_with_file_warnings' : 'completed';

    await this.execute(
      `UPDATE lead_deletion_audit
       SET status = ?, pre_counts_json = ?, post_counts_json = ?, dynamic_tables_json = ?, file_cleanup_json = ?, completed_at = UTC_TIMESTAMP()
       WHERE operation_id = ?`,
      [
        finalStatus,
        JSON.stringify(deletedCounts),
        JSON.stringify({ leads: 0 }),
        JSON.stringify(dynamicTable ? [dynamicTable] : []),
        JSON.stringify(fileCleanup),
        operationId,
      ],
    );

    await this.writeDbmsAudit({
      entityType: 'lead',
      entityId: leadId,
      action: 'single_lead_delete',
      remarks: `op=${operationId} ref=${lead.lead_id} status=${finalStatus} reason=${reason}`,
      userId: user.id,
      ipAddress,
    });

    return {
      operationId,
      leadId,
      leadRef: lead.lead_id,
      status: finalStatus,
      deletedCounts,
      retainedCounts,
      fileCleanup,
    };
  }

  canPurgeLeads(user: AuthUser): boolean {
    if (user.clientId || user.vendorId) return false;
    const norm = normalizeRole(user.role);
    if (!norm) return false;
    if (norm === 'admin') return true;
    const perms = Array.isArray(user.permissions) ? user.permissions : [];
    return (
      perms.includes('*') ||
      perms.includes('leads.purge') ||
      roleHasPermission(norm, 'leads.purge')
    );
  }

  assertCanPurgeLeads(user: AuthUser): void {
    if (!this.canPurgeLeads(user)) {
      throw new ForbiddenException('You do not have permission to access global lead purge');
    }
  }

  private qual(schemaOverride: string | undefined, tableName: string): string {
    assertSafeIdentifier(tableName, 'table');
    if (!schemaOverride) return `\`${tableName}\``;
    assertSafeIdentifier(schemaOverride, 'table');
    return `\`${schemaOverride}\`.\`${tableName}\``;
  }

  private async collectGlobalSnapshot(schemaOverride?: string) {
    const pool = getPool();
    const q = (t: string) => this.qual(schemaOverride, t);

    const countTable = async (t: string): Promise<number> => {
      const [rows] = await pool.query<Array<{ cnt: number } & any>>(
        `SELECT COUNT(*) AS cnt FROM ${q(t)}`,
      );
      return Number(rows[0]?.cnt ?? 0);
    };

    const totalLeads = await countTable('leads');
    const leadActivityCount = await countTable('lead_activity');
    const leadFilesCount = await countTable('lead_files');
    const formSubmissionsCount = await countTable('form_submissions');

    const [dynRows] = await pool.query<Array<{ TABLE_NAME: string } & any>>(
      schemaOverride
        ? `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
           WHERE TABLE_SCHEMA = ? AND TABLE_NAME LIKE 'leads\\_%'
           ORDER BY TABLE_NAME ASC`
        : `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'leads\\_%'
           ORDER BY TABLE_NAME ASC`,
      schemaOverride ? [schemaOverride] : [],
    );

    const dynamicTables: Array<{ tableName: string; rowCount: number }> = [];
    for (const r of dynRows) {
      const tn = String(r.TABLE_NAME || '');
      if (!/^leads_[A-Za-z0-9_]+$/.test(tn)) continue;
      const rowCount = await countTable(tn);
      dynamicTables.push({ tableName: tn, rowCount });
    }

    const retainedCounts = {
      qa_audit_logs: await countTable('qa_audit_logs'),
      call_transcripts: await countTable('call_transcripts'),
      call_qa_analysis: await countTable('call_qa_analysis'),
      campaign_delivery_files: await countTable('campaign_delivery_files'),
      lead_upload_runs: await countTable('lead_upload_runs').catch(() => 0),
      lead_upload_rejections: await countTable('lead_upload_rejections').catch(() => 0),
    };

    const [recRows] = await pool.query<Array<{ p: string } & any>>(
      `SELECT recording_path AS p FROM ${q('leads')} WHERE recording_path IS NOT NULL AND recording_path <> ''`,
    );
    const [fileRows] = await pool.query<Array<{ p: string } & any>>(
      `SELECT file_path AS p FROM ${q('lead_files')} WHERE file_path IS NOT NULL AND file_path <> ''`,
    );

    const allPaths = Array.from(
      new Set([...recRows.map((r) => String(r.p)), ...fileRows.map((r) => String(r.p))]),
    );
    let eligibleStorageFiles = 0;
    let protectedLegacyOrUnsafePaths = 0;
    const storageRootRaw = path.resolve(this.leadStorageService.getRootDir());
    for (const rel of allPaths) {
      const norm = rel.replace(/\\/g, '/').replace(/\0/g, '').replace(/^\/+/, '');
      const cand = path.resolve(storageRootRaw, norm);
      if (
        !norm ||
        norm.includes('..') ||
        path.isAbsolute(rel) ||
        norm.toLowerCase().startsWith('uploads/') ||
        norm.toLowerCase().includes('demandflowbridge-main') ||
        !cand.startsWith(storageRootRaw + path.sep)
      ) {
        protectedLegacyOrUnsafePaths++;
      } else {
        eligibleStorageFiles++;
      }
    }

    const snapshotPayload = JSON.stringify({
      totalLeads,
      leadActivityCount,
      leadFilesCount,
      formSubmissionsCount,
      dynamicTotal: dynamicTables.reduce((a, b) => a + b.rowCount, 0),
    });
    const previewSnapshotHash = crypto
      .createHash('sha256')
      .update(snapshotPayload)
      .digest('hex');

    return {
      totalLeads,
      totalDynamicTables: dynamicTables.length,
      dynamicTables,
      leadActivityCount,
      leadFilesCount,
      formSubmissionsCount,
      retainedCounts,
      fileSummary: {
        totalDbPaths: allPaths.length,
        eligibleStorageFiles,
        protectedLegacyOrUnsafePaths,
      },
      allPaths,
      previewSnapshotHash,
    };
  }

  async previewGlobalPurge(user: AuthUser, schemaOverride?: string) {
    this.assertCanPurgeLeads(user);
    await this.ensureAuditTable();
    const snap = await this.collectGlobalSnapshot(schemaOverride);
    return {
      totalLeads: snap.totalLeads,
      totalDynamicTables: snap.totalDynamicTables,
      dynamicTables: snap.dynamicTables,
      leadActivityCount: snap.leadActivityCount,
      leadFilesCount: snap.leadFilesCount,
      formSubmissionsCount: snap.formSubmissionsCount,
      retainedCounts: snap.retainedCounts,
      fileSummary: snap.fileSummary,
      previewSnapshotHash: snap.previewSnapshotHash,
    };
  }

  async listPurgeAudits(user: AuthUser) {
    this.assertCanPurgeLeads(user);
    await this.ensureAuditTable();
    return this.findMany<Record<string, unknown>>(
      `SELECT id, operation_id, operation_type, lead_id, lead_ref, actor_id, actor_role,
              reason, status, pre_counts_json, post_counts_json, retained_counts_json,
              file_cleanup_json, error_message, started_at, completed_at
       FROM lead_deletion_audit
       ORDER BY id DESC
       LIMIT 30`,
    );
  }

  async executeGlobalPurge(
    input: {
      confirmText: string;
      reason: string;
      previewSnapshotHash: string;
      finalConfirmed: boolean;
      deleteFiles?: boolean;
      injectFailureStage?: string;
    },
    user: AuthUser,
    ipAddress?: string | null,
    schemaOverride?: string,
  ) {
    this.assertCanPurgeLeads(user);
    await this.ensureAuditTable();

    if (!input.finalConfirmed) {
      throw new BadRequestException('Final confirmation is required to execute global purge.');
    }
    if (String(input.confirmText || '').trim().toUpperCase() !== 'DELETE ALL') {
      throw new BadRequestException('Type DELETE ALL to confirm global lead purge.');
    }
    const reason = String(input.reason || '').trim();
    if (reason.length < 3) {
      throw new BadRequestException('A mandatory purge reason (at least 3 characters) is required.');
    }
    const expectedHash = String(input.previewSnapshotHash || '').trim();
    if (!expectedHash) {
      throw new BadRequestException('Dry-run previewSnapshotHash is required.');
    }

    const pool = getPool();
    const lockName = schemaOverride
      ? `dfbridge_purge_${schemaOverride}`
      : 'dfbridge_global_lead_purge';
    const [lockRows] = await pool.query<Array<{ acquired: number } & any>>(
      'SELECT GET_LOCK(?, 10) AS acquired',
      [lockName],
    );
    if (Number(lockRows[0]?.acquired ?? 0) !== 1) {
      throw new ConflictException('Another purge operation is currently in progress.');
    }

    const operationId = `purge_${crypto.randomUUID()}`;
    const normRole = normalizeRole(user.role) || user.role;
    const q = (t: string) => this.qual(schemaOverride, t);
    const auditTable = this.qual(schemaOverride, 'lead_deletion_audit');
    const dbmsAuditTable = this.qual(schemaOverride, 'dbms_audit_logs');

    try {
      const snap = await this.collectGlobalSnapshot(schemaOverride);
      if (snap.previewSnapshotHash !== expectedHash) {
        throw new ConflictException(
          'Lead counts changed since dry-run preview. Please refresh the preview and confirm again.',
        );
      }

      const preCounts = {
        leads: snap.totalLeads,
        lead_activity: snap.leadActivityCount,
        lead_files: snap.leadFilesCount,
        form_submissions: snap.formSubmissionsCount,
        dynamic_tables: snap.dynamicTables.reduce((a, b) => a + b.rowCount, 0),
      };

      await pool.execute(
        `INSERT INTO ${auditTable}
         (operation_id, operation_type, actor_id, actor_role, reason, status, pre_counts_json, retained_counts_json, dynamic_tables_json, ip_address, started_at)
         VALUES (?, 'global_purge', ?, ?, ?, 'pending', ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [
          operationId,
          user.id,
          normRole,
          reason.slice(0, 500),
          JSON.stringify(preCounts),
          JSON.stringify(snap.retainedCounts),
          JSON.stringify(snap.dynamicTables.map((d) => d.tableName)),
          ipAddress ?? null,
        ],
      );

      try {
        await withTransaction(async (conn) => {
          await conn.execute(`DELETE FROM ${q('lead_activity')}`);
          await conn.execute(`DELETE FROM ${q('lead_files')}`);
          await conn.execute(`DELETE FROM ${q('form_submissions')}`);
          for (const d of snap.dynamicTables) {
            await conn.execute(`DELETE FROM ${q(d.tableName)}`);
          }
          if (input.injectFailureStage === 'before_leads_delete') {
            throw new Error('Injected failure during global purge transaction');
          }
          await conn.execute(`DELETE FROM ${q('leads')}`);
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Global purge transaction failed';
        await pool
          .execute(
            `UPDATE ${auditTable}
             SET status = 'failed', error_message = ?, completed_at = UTC_TIMESTAMP()
             WHERE operation_id = ?`,
            [msg.slice(0, 500), operationId],
          )
          .catch(() => undefined);
        throw err;
      }

      const fileCleanup = await this.cleanupStorageFiles(
        snap.allPaths,
        Boolean(input.deleteFiles),
      );
      const finalStatus =
        fileCleanup.failed.length > 0 ? 'completed_with_file_warnings' : 'completed';

      const postSnap = await this.collectGlobalSnapshot(schemaOverride);
      const postCounts = {
        leads: postSnap.totalLeads,
        lead_activity: postSnap.leadActivityCount,
        lead_files: postSnap.leadFilesCount,
        form_submissions: postSnap.formSubmissionsCount,
        dynamic_tables: postSnap.dynamicTables.reduce((a, b) => a + b.rowCount, 0),
      };

      await pool.execute(
        `UPDATE ${auditTable}
         SET status = ?, post_counts_json = ?, file_cleanup_json = ?, completed_at = UTC_TIMESTAMP()
         WHERE operation_id = ?`,
        [finalStatus, JSON.stringify(postCounts), JSON.stringify(fileCleanup), operationId],
      );

      await pool
        .execute(
          `INSERT INTO ${dbmsAuditTable}
           (entity_type, entity_id, action, field_name, old_value, new_value, remarks, user_id, module_source, ip_address)
           VALUES ('lead_purge', 0, 'global_lead_purge', NULL, NULL, NULL, ?, ?, 'm6f_lead_purge', ?)`,
          [
            `op=${operationId} status=${finalStatus} purged=${preCounts.leads} reason=${reason}`.slice(
              0,
              500,
            ),
            user.id,
            ipAddress ?? null,
          ],
        )
        .catch(() => undefined);

      return {
        operationId,
        status: finalStatus,
        preCounts,
        postCounts,
        retainedCounts: postSnap.retainedCounts,
        dynamicTablesProcessed: snap.dynamicTables.length,
        fileCleanup,
      };
    } finally {
      await pool.query('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => undefined);
    }
  }
}
