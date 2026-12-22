# M6F-1 Single-Lead Delete Permission & Security Tests

**Date:** 2026-12-21  
**Test File:** `apps/api/src/modules/leads/milestone6f1.test.ts` (**4/4 PASS**)

## Verified Cases
1. `admin`, `director`, `manager_director`, and `operations_director` allowed (`completed`).
2. `operations_manager` and `sdr` rejected (`ForbiddenException`).
3. Cross-client (`clientId: 1`) and cross-vendor (`vendorId: 1`) IDOR attempts rejected (`ForbiddenException`).
4. Invalid lead ID (`0`), wrong confirmation (`WRONG`), short/missing reason (`ab`), missing lead (`99999999`), and duplicate delete request rejected (`BadRequestException` / `NotFoundException`).
5. Unsafe SQL dynamic table identifier (`leads; DROP TABLE leads`) rejected by `assertSafeIdentifier()`.
6. Path traversal (`../../etc/passwd`) and legacy PHP storage (`uploads/recordings/legacy_php_file.mp3`) skipped and protected.
7. Transaction rollback on injected failure (`before_lead_delete`) leaves `leads` intact and records `'failed'` in `lead_deletion_audit`.
