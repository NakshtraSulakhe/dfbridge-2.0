# M6A Permission Test Results

Verified via `apps/api/src/modules/leads/milestone6a.test.ts` and `@dfbridge/permissions`:

| Check | Role / Actor | Expected | Observed | Status |
|---|---|---|---|---|
| `roleHasPermission(..., 'leads.entry')` | `agent`, `operations_manager`, `admin` | `true` | `true` | PASS |
| `roleHasPermission(..., 'leads.entry')` | `sdr`, `client_admin` | `false` | `false` | PASS |
| Campaign list & form access | Assigned `agent` (`campaign_user_assignments`) | Allowed for `Active` campaign | Returned Active campaign; excluded `Paused` campaign | PASS |
| Campaign form access | Unassigned `agent` | `ForbiddenException` (403) | Rejected with `ForbiddenException` | PASS |
| Campaign form access | `operations_manager` | Allowed for `Active` campaign | Returned Active campaign | PASS |
| Lead file download (`getAuthorizedLeadFile`) | Assigned `agent` / owner | Allowed | File resolved and readable | PASS |
| Lead file download (`getAuthorizedLeadFile`) | Unassigned `agent` | `ForbiddenException` (403) | Rejected with `ForbiddenException` | PASS |
