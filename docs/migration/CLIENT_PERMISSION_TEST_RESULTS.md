# Client Permission Test Results — Milestone 3B

**Source:** `apps/api/src/modules/clients/milestone3b.test.ts`

| Check | Actor | Target / Action | Expected | Actual | Status |
|---|---|---|---|---|---|
| Cross-client detail access | `client_admin` (`clientId=100`) | `getClientById(200)` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Cross-client billing write | `client_admin` (`clientId=100`) | `upsertBillingProfile(200)` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Cross-client portal user create | `client_admin` (`clientId=100`) | `createClientUser(200)` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| `client_sdr` billing write | `client_sdr` (`clientId=100`) | `upsertBillingProfile(100)` (own client) | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| `client_sdr` client create | `client_sdr` (`clientId=100`) | `saveClient()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Invalid portal role | `admin` | `createClientUser(..., role: 'admin')` | `BadRequestException` (400) | `BadRequestException` thrown | **VERIFIED** |
| Own client billing & detail | `client_admin` (`clientId=created.id`) | `upsertBillingProfile()` + `getClientById()` | Success | Saved & read cleanly | **VERIFIED** |
