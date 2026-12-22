# Sales Final Conversion & Transaction Test Results

**Legacy Reference:** `convertSalesLeadToClient()`, `generateClientCode()`, `upsertSalesClientOwnership()` (`includes/functions.php:7813-7883`)  
**New Implementation:** `ConversionService.convertToClient()` (`apps/api/src/modules/sales/conversion/conversion.service.ts`)

| Scenario | Test Coverage | Expected Behavior | Observed Result | Status |
|---|---|---|---|---|
| **Client Code format** | `milestone3a.test.ts` #1 | `DFB-<3_ALPHA>-<4_DIGIT>` (`DFB-ACM-0421`), numeric fallback `DFB-CL-<4_DIGIT>` | Exact match (`DFB-ACM-0421`, `DFB-CL-0007`) | **VERIFIED** |
| **Non-Closed-Won rejection** | `milestone3a.test.ts` #4 | Reject conversion when `status !== 'Closed Won'` | `BadRequestException` thrown | **VERIFIED** |
| **SDR role rejection** | `milestone3a.test.ts` #3 | Reject conversion by `sdr` server-side | `ForbiddenException` thrown | **VERIFIED** |
| **Successful transactional conversion** | `milestone3a.test.ts` #4 | Inserts `clients`, `client_contacts`, `sales_client_ownership`, links `sales_leads.client_id`, logs `sales_lead_activities` inside `withTransaction` (`FOR UPDATE` row lock) | `clientId > 0`, `clientCode` matches `^DFB-[A-Z0-9-]+$`, all records linked | **VERIFIED** |
| **Idempotent retry** | `milestone3a.test.ts` #4 | Re-calling `convertToClient()` returns `{ alreadyConverted: true, clientId }` without duplicating `clients` or `client_contacts` | `alreadyConverted === true`, same `clientId` | **VERIFIED** |
| **Mid-transaction rollback** | `milestone3a.test.ts` #6 | Simulated failure on 3rd SQL write rolls back `clients`, `client_contacts`, `sales_leads.client_id` | `clients` count for synthetic company = `0`, `sales_leads.client_id` remains `NULL` | **VERIFIED** |
