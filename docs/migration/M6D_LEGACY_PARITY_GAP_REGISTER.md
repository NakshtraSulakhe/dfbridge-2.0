# M6D Legacy Parity Gap Register

| ID | Area | Legacy PHP Behavior | M6D 2.0 Behavior | Severity | Status / Target |
|---|---|---|---|---|---|
| GAP-M6C-02 | `accepted_duplicates` threshold (`0/1/2/3`) | `dfDuplicateValidateInput`: `current >= max(1, limit)` | `evaluateDuplicateLimit()` shared across M6A & M6D | High | **RESOLVED** (Verified in `milestone6d.test.ts`) |
| GAP-M6D-01 | Synchronous vs BullMQ async execution | `bulk-upload.php` streams SSE progress in HTTP POST | `POST /leads/bulk-upload` processes deterministically with `idempotency_key` (`<= 10,000` rows); BullMQ `lead-imports` worker queue offloading for `> 10,000`-row background runs can be wired when Redis daemon is provisioned | Low | **PARTIAL** (Sync up to 10k rows verified; async BullMQ worker optional enhancement) |
| GAP-M6D-02 | Success report file generation | `bulk-upload.php` writes `success_report_file` `.xls` | `lead_upload_runs.inserted_rows` & `leads` records tracked; `rejected_report_file` downloadable as CSV/XLSX | Low | **PARTIAL** (Rejection report verified; optional success XLS export in M6E Export) |
