# Lead Purge File Storage Mapping

**Sources:** `leads-purge.php` (`55–102`), `functions.php` (`5876–5928`, `6010–6036`)

## 1. File Paths Targeted by Legacy Deletion
- **Primary recording:** `leads.recording_path`
- **Additional recordings & dynamic field files:** `lead_files.file_path`
- **Conditional execution:** Files are **only** unlinked from disk when `delete_files=1` is explicitly checked in the form. If unchecked, DB rows are deleted while physical files remain orphaned on disk.

## 2. Path Traversal Guard in Legacy PHP
- Normalizes `\` and `\0`, strips leading `/`, resolves `realpath($root . '/' . $rel)`, and verifies `str_starts_with($full, $root) && is_file($full)` before `@unlink($full)`.
- Note: Legacy `deleteLeadRecording()` (`functions.php:6032`) intentionally does **not** unlink physical files to prevent accidental loss.

## 3. 2.0 Storage Alignment
- Must resolve against both `LeadStorageService.getRootDir()` (`storage/lead_files`) and read-only legacy storage (`../Demandflowbridge-main/uploads/...` — **never** unlink files inside the legacy PHP directory from 2.0 while parallel-running!).
