# M6C Acceptance Matrix

| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Legacy duplicate search (`check_duplicates.php` / `findDuplicateLeads`) with PII masking & vendor/client isolation | `LeadsDuplicatesService.searchDuplicates` | `milestone6c.test.ts` + Browser QA + `M6C_FINAL_ACCEPTANCE_AUDIT.md` | VERIFIED |
| Flagged duplicate/suppression queue (`Duplicate/Supp` ENUM) | `LeadsDuplicatesService.listDuplicateQueue` + `/leads/duplicates` | `milestone6c.test.ts` + Browser QA | VERIFIED |
| Authorized duplicate review & override + `qa_audit_logs` + `lead_activity` + dynamic table sync | `LeadsDuplicatesService.resolveDuplicateLead` | `milestone6c.test.ts` | VERIFIED |
| 90-day client `Delivered` domain suppression list & domain checker | `LeadsDuplicatesService.listSuppressionEntries` / `checkDomainSuppression` + `/leads/suppression` | `milestone6c.test.ts` + Browser QA | VERIFIED |
| Concurrent duplicate submission lock (`GET_LOCK`) | `LeadsEntryService.submitLead` | `milestone6c.test.ts` | VERIFIED |
| Responsive Light/Dark UI (`320px–1920px`) | `/leads/duplicates` & `/leads/suppression` | Browser QA + `next build` | VERIFIED |
| Database integrity (`0` production delta) | Isolated synthetic fixtures + `after()` cleanup | `M6C_DATA_INTEGRITY_REPORT.md` | VERIFIED |
| Per-field `accepted_duplicates >= 2` off-by-one (`dfDuplicateValidateInput`) | `LeadsEntryService` (`matchCount > limit` vs `>= limit` when `limit >= 2`) | `M6C_LEGACY_PARITY_GAP_REGISTER.md` (`GAP-M6C-02`) | PARTIAL (carry to M6D) |
