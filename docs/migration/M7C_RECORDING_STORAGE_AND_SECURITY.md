# M7C Recording Storage & Security

**Date:** 2026-12-22

## Storage & Streaming Rules
1. **Storage Root:** `LeadStorageService.getRootDir()` (`UPLOAD_ROOT` or `storage/lead_files`).
2. **Path Traversal & IDOR Prevention:**
   - `LeadStorageService.resolveDownload(relativePath)` normalizes slashes, rejects `..`, and verifies `resolved.startsWith(rootDir + path.sep)`.
   - Recording endpoint validates that the requested `recordingId` belongs to the requested `leadId` (`lead_files.lead_id = ? AND lead_files.id = ?`).
   - Physical file paths (`file_path`, `absolutePath`) are **never** exposed in API responses.
3. **Authorization:**
   - Authenticated session required (`JwtAuthGuard`).
   - Lead & campaign scope enforced via `QaRecordingService.assertLeadAccess` before file access.
4. **HTTP Range Streaming:**
   - Supports `Range: bytes=start-end` -> `206 Partial Content` with `Content-Range`, `Accept-Ranges: bytes`, `Content-Length`, and `fs.createReadStream(abs, { start, end })`.
   - Full file -> `200 OK` with `Content-Length`, `Accept-Ranges: bytes`, and `fs.createReadStream(abs)`.
   - Correct audio MIME types (`audio/mpeg`, `audio/wav`, `audio/mp4`, `audio/aac`, `audio/ogg`).
   - Streams directly via Express `@Res()` without JSON wrapping.
5. **Historical Recording `lead_files.id = 20330` Investigation:**
   - `lead_files` row `20330` (`lead_id = 12468665`) stores `file_path = 'uploads/lead_files/rec_20261217_132217_2186fbb6f837.wav'`.
   - Resolved path `storage/lead_files/uploads/lead_files/rec_20261217_132217_2186fbb6f837.wav` does **not** exist on local disk (`Exists on disk: false`).
   - Retaining `404 Not Found` for missing physical media is the correct, safe behavior (local-environment data limitation).
