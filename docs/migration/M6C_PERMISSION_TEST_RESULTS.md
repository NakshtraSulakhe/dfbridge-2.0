# M6C Permission & Security Test Results

Verified via `apps/api/src/modules/leads/milestone6c.test.ts`:

| Check | Actor | Target | Expected | Result |
|---|---|---|---|---|
| Live duplicate search PII masking | `agent` (`990802`) | Other agent's lead in shared campaign | Existence match with `email = 'Protected'`, `can_open_detail = false` | PASS |
| Vendor isolation on `all_data` duplicate search | `vendor_admin` (`8801`) | Internal agent leads | `0` matches returned | PASS |
| Vendor blocked from global suppression list | `vendor_admin` (`8801`) | `listSuppressionEntries` | `ForbiddenException` (403) | PASS |
| Unauthorized duplicate resolution | `agent` (`990801`) | `resolveDuplicateLead` | `ForbiddenException` (403) | PASS |
| Mandatory reason validation on override | `qa_manager` (`990804`) | Blank `qa_comment` | `BadRequestException` (400) | PASS |
| Authorized duplicate resolution & audit | `qa_manager` (`990804`) | `Duplicate/Supp` → `Rectified` | Syncs `leads`, `leads_*`, `qa_audit_logs`, `lead_activity` | PASS |
| Concurrent duplicate submission race | 2× simultaneous `submitLead` | Same email (`accepted_duplicates: 0`) | 1 succeeds, 1 throws `ConflictException` | PASS |
