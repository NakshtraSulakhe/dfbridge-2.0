# Client Confidentiality & Authorization Audit — Milestone 3B

**Legacy Source:** `../Demandflowbridge-main/modules/clients/clients.php` (`requireRole(['admin','director','manager_director','sales_director','sales_manager'])`), `client-users.php`, `client-billing.php`, `client-campaigns.php`, `client-leads.php`, `includes/functions.php` (`crmCampaignDisplayName()`)  
**New Implementation:** `apps/api/src/modules/clients/clients.service.ts` & `clients.controller.ts`

---

## 1. Role-Based Confidentiality Matrix

| Role / Group | `GET /clients` & `GET /clients/:id` | `POST /clients/check-duplicate` | Create/Edit Client & Contacts | Portal Users & Campaign Sync | `PUT /clients/:id/ownership` | `GET/PUT /clients/:id/billing` | `GET /clients/:id/campaigns` & `/leads` |
|---|---|---|---|---|---|---|---|
| `admin`, `director`, `manager_director`, `sales_director`, `sales_manager` | **ALLOW** (all clients) | **ALLOW** (verified in audit fix) | **ALLOW** | **ALLOW** | **ALLOW** | **ALLOW** | **ALLOW** (`crmCampaignDisplayName`) |
| `client_admin` | **SCOPED** (`actor.clientId` only; `403` on other clients) | **DENY (`403`)** | **DENY (`403`)** | **SCOPED** (`actor.clientId` only) | **DENY (`403`)** | **SCOPED** (read/write own `clientId` only) | **SCOPED** (own `clientId` only) |
| `client_sdr` | **SCOPED** (`actor.clientId` only; `403` on other clients) | **DENY (`403`)** | **DENY (`403`)** | **READ ONLY** (cannot create/toggle) | **DENY (`403`)** | **READ ONLY** (`403` on `PUT /billing`) | **SCOPED** (own `clientId` only) |
| `operations_director`, `operations_manager` | **DENY (`403`)** (even though `roles.ts` grants `clients.access`) | **DENY (`403`)** (fixed in this audit) | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** |
| `sdr`, `qa_director`, `qa_manager`, `qa_agent`, `operations_agent`, `vendor_*` | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** | **DENY (`403`)** |

## 2. Audit Finding & Remediation
- **Finding:** `POST /api/v1/clients/check-duplicate` previously relied only on `@RequirePermission('clients.access', 'clients.directory.page')`, which `operations_director` and `operations_manager` possess in `packages/permissions/src/roles.ts`.
- **Remediation:** Updated `ClientsService.findDuplicateClients()` and `ClientsController.checkDuplicate()` to enforce `assertCanManageInternalClients(actor)` so non-manager roles cannot probe confidential client names/domains.
- **Campaign Display Masking:** `getClientCampaignsInternal()` formats `displayName` using `clientCode` / `campaignCode` (`<Name> (<Code>)`), matching `crmCampaignDisplayName()`.
- **Verification:** All confidentiality assertions pass in `apps/api/src/modules/clients/milestone3b.test.ts` (`2/2` tests).
