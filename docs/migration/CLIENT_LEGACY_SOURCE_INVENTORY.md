# Client Legacy Source Inventory — Milestone 3B Phase 0

## 1. Legacy PHP Pages (`../Demandflowbridge-main/modules/`)
- `modules/clients/clients.php` (1028 lines) — Main Client Directory, search (`q`), Add/Edit Client modal (`save_client` + tags), Client Info popup (`#clientInfoModal`), Client Details panel, Contacts (`add_contact`), and inline Client Users (`create_client_user`, `set_user_active`, `delete_client_user`, `get_client_users`).
- `modules/clients/client-users.php` (597 lines) — Dedicated Client Login & Campaign Assignment manager (`create_client_user`, `set_user_active_client`, `list_client_user_campaigns`, `save_client_user_campaigns`).
- `modules/clients/client-billing.php` (124 lines) — Client Billing Profile editor (`getClientBillingProfile`, `upsertClientBillingProfile`).
- `modules/clients/client-campaigns.php` (625 lines) & `client-campaign-details.php` — Client-scoped campaign listing, status updates, and `client_sdr` assignment.
- `modules/clients/client-leads.php` & `client-lead-details.php` — Client-scoped delivered lead views.
- `modules/dashboard/client-dashboard.php` — Client portal landing dashboard.

## 2. Shared PHP Helpers (`../Demandflowbridge-main/includes/functions.php`)
- `getClientCodes()`, `getClientCodeById(int $clientId)`, `getClientIdByCode(string $clientCode)`
- `crmCampaignDisplayName()`, `crmCampaignNameOnly()`, `crmCampaignNameWithClientCode()` — client-code display & confidentiality formatting
- `findDuplicateClientsByNameOrDomain(string $name, string $website)`
- `generateClientCode(string $companyName = '')`
- `convertSalesLeadToClient(int $salesLeadId, int $actorUserId)`
- `upsertSalesClientOwnership(int $clientId, int $ownerId, ?int $managerId, int $assignedBy, ?int $sourceSalesLeadId = null)`
- `getSalesOwnerForClient(int $clientId)`
- `getClientUsersByRole(int $clientId, string $role = 'client_sdr')`
- `getClientCampaignIdsForClient(int $clientId)`, `clientOwnsCampaign(int $clientId, int $campaignId)`
- `syncClientUserCampaignAssignments(int $userId, int $clientId, int $assignedBy = 0)`
- `getClientBillingProfile(int $clientId)`, `upsertClientBillingProfile(int $clientId, array $data, int $userId)`

## 3. Existing MySQL Tables & Verified Baseline Counts (`leads`)
- `clients` (**24** rows): `id, client_code, name, website, industry, notes, created_by, created_at, updated_at, website_domain, country`
- `client_contacts` (**22** rows): `id, client_id, name, email, phone, title, created_at`
- `client_billing_profiles` (**0** rows): `client_id, billing_name, billing_email, billing_phone, billing_address, tax_id, bank_name, bank_account_name, bank_account_number, bank_ifsc_swift, bank_iban, notes, updated_by, updated_at`
- `client_sdr_map` (**0** rows): `client_id, sdr_user_id, assigned_by, assigned_at`
- `sales_client_ownership` (**27** rows): `client_id, owner_id, manager_id, source_sales_lead_id, assigned_at, assigned_by`
- Related supporting tables: `tags`, `client_tags`, `users` (`client_id`), `campaign_details` (`client_id`, `status`), `campaign_user_assignments`.
