# Bulk Import Processing Mapping (M6D)

| Stage | Legacy PHP (`bulk-upload.php`) | M6D Implementation (`LeadsBulkService`) |
|---|---|---|
| Pre-flight file & header validation | Missing header, missing required columns, `.csv/.xlsx/.xls` | Validates size (`<= 20 MB`), rows (`<= 10,000`), rejects duplicate headers, missing columns, and unknown columns |
| Recording ZIP validation | `ZipArchive`, `recording_file` column required, audio extensions (`mp3/wav/m4a/aac/ogg`), duplicate filename check | `AdmZip` with zip-slip (`..`, `/`, `\0`) & zip-bomb (`<= 150 MB`, `<= 500` entries, `<= 250 MB` uncompressed) guards + `LeadStorageService.saveRecording` |
| Idempotency & Run tracking | `lead_upload_runs` (`token`, `uploaded_by`, `total_rows`, `inserted_rows`, `rejected_rows`, `finished_at`) | Deterministic 40-char SHA-256 `token` from `campaignId:userId:idempotencyKey`; finished runs return `idempotent_replay: true` without re-importing |
| Partial-success row loop | Per-row validation, `dfDuplicateValidateInput`, `findClientDomainSuppressionLead`, `leads` + `form_submissions` + `leads_*` + `lead_files` | Each valid row commits inside `withTransaction` (`GET_LOCK`) and increments `inserted_rows`; invalid/duplicate/suppressed rows clean up extracted files, insert into `lead_upload_rejections`, and continue |
