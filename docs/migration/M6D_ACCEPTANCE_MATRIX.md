# M6D Acceptance Matrix

| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Resolve `GAP-M6C-02` (`accepted_duplicates` 0/1/2/3 parity) | `lead-duplicate-rules.util.ts` (`evaluateDuplicateLimit`) in M6A & M6D | `milestone6d.test.ts` + `milestone6a.test.ts` | VERIFIED |
| Campaign-specific CSV/XLSX templates (15 base + custom fields, `#ACCEPTED_VALUES`, `#SAMPLE`) | `LeadsBulkService.generateTemplate` | `milestone6d.test.ts` + Browser QA | VERIFIED |
| Partial-success row processing, `lead_upload_runs` & `lead_upload_rejections` | `LeadsBulkService.processBulkUpload` | `milestone6d.test.ts` | VERIFIED |
| Recording ZIP security (zip-slip, bomb limits, extension & duplicate checks) | `LeadsBulkService.parseAndValidateZip` + `LeadStorageService` | `milestone6d.test.ts` | VERIFIED |
| Idempotent retry, changed-payload rejection & interrupted-run guard | `LeadsBulkService.processBulkUpload` (`payload_hash` + `finished_at` checks) | `milestone6d.test.ts` + `M6D_FINAL_ACCEPTANCE_AUDIT.md` | VERIFIED |
| `/leads/bulk-upload` Neumorphism Light/Dark UI (`320px–1920px`) | `apps/web/src/app/leads/bulk-upload/page.tsx` | Browser QA + `next build` | VERIFIED |
| Database integrity (`0` production delta) | Isolated synthetic fixtures + `after()` cleanup | `M6D_FINAL_DATA_INTEGRITY.md` | VERIFIED |
| Async BullMQ `lead-imports` offloading (`> 10k` rows) & success `.xls` export | Sync HTTP processing (`<= 10k` rows) verified | `M6D_LEGACY_PARITY_GAP_REGISTER.md` (`GAP-M6D-01`, `GAP-M6D-02`) | PARTIAL (non-blocking) |
