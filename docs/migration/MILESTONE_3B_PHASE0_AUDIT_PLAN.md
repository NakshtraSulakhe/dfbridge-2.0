# Milestone 3B — Phase 0 Audit Plan: Client Management & Client Ownership

**Governance:** Follow `docs/migration/LEGACY_PARITY_GOVERNANCE.md`. Do NOT begin implementing Client Management until all Phase 0 mapping documents are completed and approved.

---

## 1. Legacy PHP Source Files to Inspect (Read-Only)

- `../Demandflowbridge-main/modules/clients/clients.php` — Client directory, creation, editing, contacts, ownership, search/filters, pagination, and campaign counts.
- `../Demandflowbridge-main/modules/clients/client-users.php` — Client portal user mapping (`client_id` on `users`).
- `../Demandflowbridge-main/modules/clients/client-billing.php` — Client billing profiles (`client_billing_profiles`).
- `../Demandflowbridge-main/modules/clients/client-campaigns.php` & `client-campaign-details.php` — Client-to-campaign relationships and campaign counts.
- `../Demandflowbridge-main/modules/clients/client-leads.php` & `client-lead-details.php` — Client lead visibility boundaries.
- `../Demandflowbridge-main/modules/dashboard/client-dashboard.php` — Client portal entry.
- `../Demandflowbridge-main/includes/functions.php` — `generateClientCode()`, `upsertSalesClientOwnership()`, client confidentiality/masking helpers, and client CRUD/query helpers.
- `../Demandflowbridge-main/config/access/manifest.php` — Client permissions and route matchers (`clients.*`, `client.*`).

## 2. Existing MySQL Schemas & Record Counts (`leads`)

- `clients` (`24` rows): `id, client_code, name, website, industry, notes, created_by, created_at, updated_at, website_domain, country`
- `client_contacts` (`22` rows): `id, client_id, name, email, phone, title, created_at`
- `client_billing_profiles` (`0` rows): `client_id, billing_name, billing_email, billing_phone, billing_address, tax_id, bank_name, bank_account_name, bank_account_number, bank_ifsc_swift, bank_iban, notes, updated_by, updated_at`
- `client_sdr_map` (`0` rows): `client_id, sdr_user_id, assigned_by, assigned_at`
- `sales_client_ownership` (`27` rows): `client_id, owner_id, manager_id, source_sales_lead_id, assigned_at, assigned_by`

## 3. Audit Scope & Required Phase 0 Investigation Areas

1. **Client Directory & Detail Pages:** Columns, labels, order, search, filters, sorting, pagination, and row actions.
2. **Client Creation & Editing Workflows:** Required/optional fields, domain normalization (`website_domain`), duplicate client detection, and edit constraints.
3. **Client Code Generation & Uniqueness:** `DFB-<3_ALPHA>-<4_DIGIT>` parity and collision handling with Milestone 3A `ConversionService`.
4. **Client Contacts & Relationships:** Multi-contact management in `client_contacts`, validation, and edit/delete rules.
5. **Client Ownership & Reassignment:** `sales_client_ownership` (`owner_id`, `manager_id`, `source_sales_lead_id`) and `client_sdr_map` interaction.
6. **Role-Based Visibility & Confidential Client-Name Rules:** Admin/Director, Sales Manager, SDR, Operations, QA, and `client_admin`/`client_user` scoping + confidential client-name masking if present in legacy PHP.
7. **Campaign Counts & Client-to-Campaign Relationships:** `campaigns` / `campaign_details.client_id` counts and drilldowns (read-only/interface preparation for Milestone 3C/Campaign Management).
8. **Activity, History & Audit Behavior:** Legacy `created_by`, `updated_at`, and audit trail logging.
9. **Upstream & Downstream Dependencies:** Consumes Sales CRM Closed-Won conversion (Milestone 3A); feeds Campaign Management, Revenue/Invoices, and Client Portal.

## 4. Phase 0 Deliverables (Required Before Coding)

1. `CLIENT_LEGACY_SOURCE_INVENTORY.md`
2. `CLIENT_FORM_MAPPING.md`
3. `CLIENT_TABLE_MAPPING.md`
4. `CLIENT_BUSINESS_RULE_MAPPING.md`
5. `CLIENT_PERMISSION_MAPPING.md`
6. `CLIENT_WORKFLOW_DEPENDENCY_MAP.md`
7. `CLIENT_MIGRATION_GAP_ANALYSIS.md`
