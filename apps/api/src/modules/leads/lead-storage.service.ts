import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export interface UploadedFileLike {
  fieldname: string;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const RECORDING_MAX_BYTES = 50 * 1024 * 1024; // 50 MB (legacy uploadRecording)
export const RECORDING_ALLOWED_EXTS = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg']);

export const FIELD_FILE_MAX_BYTES = 15 * 1024 * 1024; // 15 MB (legacy saveLeadFieldFile)
export const FIELD_FILE_ALLOWED_EXTS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'csv',
  'xls',
  'xlsx',
  'png',
  'jpg',
  'jpeg',
  'mp3',
  'wav',
  'm4a',
]);

const EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

@Injectable()
export class LeadStorageService {
  private readonly rootDir: string;

  constructor() {
    this.rootDir = path.resolve(
      process.env.UPLOAD_ROOT || path.resolve(process.cwd(), 'storage', 'lead_files'),
    );
  }

  getRootDir(): string {
    return this.rootDir;
  }

  private getExt(originalname: string): string {
    const base = path.basename(originalname || '');
    const idx = base.lastIndexOf('.');
    if (idx < 0 || idx === base.length - 1) return '';
    return base.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private resolveSafePath(relativePath: string): string {
    const cleaned = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('..')) {
      throw new BadRequestException('Invalid file path');
    }
    const resolved = path.resolve(this.rootDir, cleaned);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new BadRequestException('File path escapes storage root');
    }
    return resolved;
  }

  validateRecording(file: UploadedFileLike): string {
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('Empty recording file');
    }
    if (file.size > RECORDING_MAX_BYTES) {
      throw new BadRequestException('Recording exceeds 50 MB limit');
    }
    const ext = this.getExt(file.originalname);
    if (!ext || !RECORDING_ALLOWED_EXTS.has(ext)) {
      throw new BadRequestException(
        `Unsupported recording format. Allowed: ${Array.from(RECORDING_ALLOWED_EXTS).join(', ')}`,
      );
    }
    return ext;
  }

  validateFieldFile(file: UploadedFileLike, fieldLabel?: string): string {
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException(`Empty file uploaded for ${fieldLabel || 'field'}`);
    }
    if (file.size > FIELD_FILE_MAX_BYTES) {
      throw new BadRequestException(`File for ${fieldLabel || 'field'} exceeds 15 MB limit`);
    }
    const ext = this.getExt(file.originalname);
    if (!ext || !FIELD_FILE_ALLOWED_EXTS.has(ext)) {
      throw new BadRequestException(
        `Unsupported file type for ${fieldLabel || 'field'}. Allowed: ${Array.from(FIELD_FILE_ALLOWED_EXTS).join(', ')}`,
      );
    }
    return ext;
  }

  async saveRecording(file: UploadedFileLike): Promise<{ relativePath: string; filename: string; ext: string }> {
    const ext = this.validateRecording(file);
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mi = String(now.getUTCMinutes()).padStart(2, '0');
    const ss = String(now.getUTCSeconds()).padStart(2, '0');
    const rand = crypto.randomBytes(6).toString('hex');
    const filename = `rec_${yyyy}${mm}${dd}_${hh}${mi}${ss}_${rand}.${ext}`;
    const relativePath = `recordings/${yyyy}/${mm}/${filename}`;
    const abs = this.resolveSafePath(relativePath);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, file.buffer);
    return { relativePath, filename, ext };
  }

  async saveFieldFile(
    leadId: string,
    fieldKey: string,
    file: UploadedFileLike,
    fieldLabel?: string,
  ): Promise<{ relativePath: string; filename: string; ext: string }> {
    const ext = this.validateFieldFile(file, fieldLabel || fieldKey);
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const safeLead = (leadId || 'LD').replace(/[^A-Za-z0-9_-]/g, '');
    const safeField = (fieldKey || 'file').replace(/[^a-z0-9_]/gi, '_').slice(0, 32);
    const rand = crypto.randomBytes(3).toString('hex');
    const filename = `L${safeLead}_${safeField}_${Date.now()}_${rand}.${ext}`;
    const relativePath = `fields/${yyyy}/${mm}/${filename}`;
    const abs = this.resolveSafePath(relativePath);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, file.buffer);
    return { relativePath, filename, ext };
  }

  async deleteFiles(relativePaths: string[]): Promise<void> {
    for (const rel of relativePaths) {
      if (!rel) continue;
      try {
        const abs = this.resolveSafePath(rel);
        await fs.unlink(abs);
      } catch {
        // Ignore cleanup errors for non-existent/invalid paths
      }
    }
  }

  async resolveDownload(relativePath: string): Promise<{
    absolutePath: string;
    filename: string;
    mimeType: string;
  }> {
    const abs = this.resolveSafePath(relativePath);
    try {
      const stat = await fs.stat(abs);
      if (!stat.isFile()) {
        throw new NotFoundException('File not found');
      }
    } catch {
      throw new NotFoundException('File not found');
    }
    const filename = path.basename(abs);
    const ext = this.getExt(filename);
    return {
      absolutePath: abs,
      filename,
      mimeType: EXT_TO_MIME[ext] || 'application/octet-stream',
    };
  }
}
