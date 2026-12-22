# Campaign Table Mapping — M5 Phase 0

**Sources:** `campaigns-manage.php`, `campaign-details.php`, `forms-manage.php`

## 1. Campaign Directory (`campaigns-manage.php`)
- **Filters:** `period` (`overall`, `this_month`, `quarterly`), `date_from`/`date_to` (`America/New_York` window), `search` (`name`, `code`, `client_code`, `client_name`), `status` tabs (`All`, `Draft`, `Active`, `Live`, `Pause`, `Complete`).
- **Columns & Sources:**
  - `SR #`, `Campaign` (`crmCampaignDisplayName` / `client_code` masking), `Client` (`client_code` for non-financial roles; `client_name` for `$canViewFinancials`), `Type` (`campaign_type`), `Status` (inline status switcher via `setCampaignStatus()` for `$canManageCampaigns`), `Timeline` (`start_date` – `end_date`), `Pacing` (`pacing-circle` progress vs `total_leads`), `Leads` (`getCampaignLeadStatsBulk()`: `total`, `pending_qa`, `approved`, `rejected`, `client_delivered`, `client_accepted`), `Financials` (`cpl`, `cpl_currency` — `$canViewFinancials` only), `Actions` (Details, Edit, Allocation, Assign Form, Vendors, Export, Delete).

## 2. Forms Directory (`forms-manage.php`)
- **Columns:** Form ID, Form Name, Fingerprint (`sha256` 64-char), Field Count (parsed `schema_json`), Assigned Campaigns (`campaign_forms`), Actions (`Edit`, `Assign to Campaign`, `Copy Form`).
