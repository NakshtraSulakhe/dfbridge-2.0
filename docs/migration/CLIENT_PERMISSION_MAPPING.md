# Client Permission Mapping — Milestone 3B Phase 0

**Source:** `../Demandflowbridge-main/config/access/manifest.php` & `modules/clients/*.php`

| Legacy Permission / Route Key | Legacy Roles Allowed | Target Scope / Restriction |
|---|---|---|
| `clients.access` / `clients.directory.page` (`clients.php`) | `admin`, `director`, `manager_director`, `sales_director`, `sales_manager` | Internal client directory, create/edit client, contacts, and inline client user actions |
| `clients.users.manage` / `clients.users.page` (`client-users.php`) | `admin`, `client_admin`, `sales_manager`, `sales_director` | `client_admin` is strictly locked to `user.client_id`; cannot access other clients |
| `clients.billing.page` (`client-billing.php`) | `admin`, `client_admin`, `client_sdr` | `client_admin` and `client_sdr` locked to `user.client_id`; `client_sdr` is **read-only** (`$canEdit = isAdmin() || isClientAdmin()`) |
| `clients.campaigns.page` (`client-campaigns.php`) | `admin`, `client_admin`, `client_sdr` | Locked to `clientOwnsCampaign($clientId, $campaignId)`; `client_sdr` cannot change status or assign SDRs |
| `clients.leads.page` (`client-leads.php`) | `admin`, `client_admin`, `client_sdr` | Client portal lead visibility only (delivered/accepted leads) |
| `dashboard.client` / `dashboard.client.page` (`client-dashboard.php`) | `admin`, `client_admin`, `client_sdr` | Client portal dashboard; external client roles blocked from all `hr.*` and internal `sales.*` permissions |
