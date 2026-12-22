# Client Conversion Mapping — `convertSalesLeadToClient()`

## Legacy Reference
- `includes/functions.php` (`generateClientCode()`, `convertSalesLeadToClient()`, `upsertSalesClientOwnership()`)
- `modules/sales/lead-view.php`

## Conversion Workflow Parity

| Step | Legacy PHP Behavior | NestJS `ConversionService.convertToClient()` | Parity |
|---|---|---|---|
| **1. Authorization** | Blocks `sdr`; allows `sales_manager`, `sales_director`, `admin` | Throws `ForbiddenException` when `normalizeRole(actor.role) === 'sdr'` | Exact |
| **2. Transaction Boundary** | `PDO::beginTransaction()` / `commit()` / `rollBack()` | `withTransaction(async (tx) => ...)` using `mysql2/promise` | Exact |
| **3. Status Guard** | Requires `sales_leads.status === 'Closed Won'` | Throws `BadRequestException` unless `status === 'Closed Won'` | Exact |
| **4. Idempotency** | Returns existing `client_id` if `sales_leads.client_id` is already populated | Returns `{ clientId, clientCode, alreadyConverted: true }` without creating duplicates | Exact |
| **5. Duplicate Client Check** | Checks `clients` by company name / domain before inserting | Checks `clients` for matching company name or website domain | Exact |
| **6. Client Code Generation** | `DFB-<3_ALPHA>-<4_DIGIT>` (fallback `DFB-CL-<4_HEX>`) checked for uniqueness against `clients.client_code` | `buildClientCodeCandidate()` / `buildFallbackClientCode()` + DB uniqueness loop | Exact |
| **7. Records Created/Updated** | Inserts `clients`, `client_contacts` (if contact present), upserts `sales_client_ownership`, sets `sales_leads.client_id` & `converted_at`, logs `sales_lead_activities` | Identical parameterized SQL operations inside `withTransaction` | Exact |
