# Sales Legacy Source Inventory — Phase 0

**Legacy PHP Source:** `../Demandflowbridge-main/modules/sales/` & `includes/functions.php`  
**MySQL Database:** `leads` (`mysql2/promise`, no ORM)

## 1. Legacy PHP Files Inspected

| File | Purpose | Allowed Roles |
|---|---|---|
| `modules/sales/dashboard.php` | Sales KPIs, monthly target progress, overdue/due follow-ups, pipeline breakdown | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/manager-map.php` | Manager ↔ SDR reporting mapping (`sales_manager_sdr_map`) | `sales_director`, `admin` |
| `modules/sales/leads.php` | Prospect pipeline listing, search, status/priority/due filters, delete, duplicate check modal | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/lead-create.php` | 3-tab Prospect Intake form (Company, Contact, Pipeline + outreach presets) + duplicate check | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/lead-view.php` | Prospect detail, edit mode, activity/follow-up logging, Closed Won -> `convertSalesLeadToClient()` | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/activity.php` | Activity & follow-up timeline / comment updates | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/check-duplicate.php` | AJAX duplicate prospect checker (`company_name`, `website`, `contact_email`, `linkedin_url`) | `sales_director`, `sales_manager`, `sdr`, `admin` |
| `modules/sales/targets.php` | Monthly SDR/Manager/Director targets (`sales_targets`), commission % (`sales_commission_settings`), `fx_rates` | `admin`, `sales_director` |
| `modules/sales/accounts.php` & `account-create.php` | Converted client accounts & `sales_client_ownership` | `sales_director`, `sales_manager`, `sdr`, `admin` |

## 2. Legacy MySQL Tables Inspected (`leads`)

| Table | Rows | Primary Key | Notes |
|---|---:|---|---|
| `sales_manager_sdr_map` | 1 | `id` | `manager_user_id`, `sdr_user_id`, `created_at` (latest row per SDR wins) |
| `sales_leads` | 216 | `id` | Prospects, statuses, priorities, `owner_id`, `sales_manager_id`, `next_follow_up_at`, `client_id` |
| `sales_lead_activities` | — | `id` | `sales_lead_id`, `status`, `comment`, `created_by`, `created_at`, `updated_by`, `updated_at` |
| `sales_targets` | 10 | `id` | `user_id`, `year`, `month`, `target_new_accounts`, `target_revenue_usd`, `assigned_by`, `assigned_at` |
| `sales_commission_settings` | 3 | `user_id` | `commission_percent`, `updated_by`, `updated_at` |
| `sales_client_ownership` | 27 | `client_id` | `owner_id`, `manager_id`, `source_sales_lead_id`, `assigned_at`, `assigned_by` |
| `sales_commissions` | 3 | `id` | `invoice_id`, `sales_user_id`, `commission_percent`, `billable_total`, `commission_amount`, `currency`, `status` |
| `fx_rates` | 36 | `rate_date` | `usd_inr`, `updated_by`, `updated_at` |
| `clients` | 24 | `id` | `client_code` (`UNIQUE`), `name`, `website`, `website_domain`, `industry`, `country`, `notes` |
| `client_contacts` | 22 | `id` | `client_id`, `name`, `email`, `phone`, `title` |
