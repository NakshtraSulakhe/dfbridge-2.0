# M6D Final Acceptance Audit

**Date:** 2026-12-19  
**Scope:** Bulk Lead Upload (`LeadsBulkService`, `lead-duplicate-rules.util.ts`, `/leads/bulk-upload`).

## 1. Template Parity
- Verified exact 15 legacy base fields (`first_name` through `recording_file`) in `bulk-upload.php:26–42`, schema `required` overrides, visible non-file custom fields (skipping `SKIP_NORMS`), `#ACCEPTED_VALUES`, `#SAMPLE`, and strict header validation (rejecting missing, duplicate, and unknown headers).

## 2. Duplicate-Limit Parity (`GAP-M6C-02` Resolved)
- `evaluateDuplicateLimit()` (`lead-duplicate-rules.util.ts`) reproduces legacy `dfDuplicateValidateInput()` (`limit = max(1, accepted_duplicates)`, blocked when `current >= limit`) across `0`, `1`, `2`, `3` for both M6A and M6D.
- Fixed in-batch double-counting discovered during initial M6D testing so committed DB rows inside `GET_LOCK` are not counted twice.

## 3. ZIP & Recording Association
- Verified exact & case-insensitive filename matching (`CALL1.MP3` → `call1.mp3`), multiple recordings (`call1.mp3|call2.mp3`), unmatched archive entries ignored, duplicate ZIP filenames rejected per row, corrupt ZIP rejection, zip-slip (`../../`, `/`, `\0`) rejection, and zip-bomb limits (`<= 150 MB`, `<= 500` entries, `<= 250 MB` uncompressed).

## 4. Partial-Success, Transaction Reliability & Idempotency
- Verified row-by-row partial-success persistence across `leads`, `form_submissions`, `leads_<campaign_code>`, `lead_files`, `lead_activity`, `lead_upload_runs`, and `lead_upload_rejections`.
- Hardened `processBulkUpload` idempotency during this audit:
  - Same `idempotency_key` + same payload replays run summary without duplicating leads.
  - Same `idempotency_key` + changed payload (`payload_hash` mismatch) throws `409 ConflictException`.
  - Interrupted / in-flight run (`finished_at IS NULL`) with same key throws `409 ConflictException`.

## 5. Regression & Closure Decision
- `milestone6a` (**6/6**), `milestone6b` (**5/5**), `milestone6c` (**4/4**), `milestone6d` (**5/5**) — **20/20 PASS**.
- Full `pnpm -r test`: **PASS** across all 9 packages (`apps/api`: 58/58).
- **M6D is formally VERIFIED and CLOSED.** M6E has not been started.
