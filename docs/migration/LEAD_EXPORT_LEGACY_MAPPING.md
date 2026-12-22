# Lead Export Legacy Mapping (M6E Phase 0)

**Source:** `../Demandflowbridge-main/modules/leads/export.php` (lines 1–795)

## 1. Access & Campaign Scoping
- Enforces `requirePermissionOrRole('leads.export.page', [])` (`leads.export`).
- Privileged internal roles (`admin`, `director`, `manager_director`, `operations_director`, `operations_manager`, `sales_director`, `sales_manager`, `sdr`, `qa*`) can export across all active campaigns.
- Non-privileged roles with `leads.export` are scoped to `getUserAssignedCampaignIds($userId)` merged with `getTeamVisibleCampaignIdsForUser($userId)`.
- **Operations Manager Restriction (`export.php:133–137, 349–357, 439–443`):** `operations_manager` is restricted to 5 base columns (`campaign_name`, `created_at`, `email`, `created_by_user`, `qa_status`) and **zero** dynamic form fields.

## 2. Export Mechanics & Formatting
- **Scope:** Exports **all** matching rows across chunked pages (`$chunkSize = 2000`), NOT only the current UI page.
- **Format & Encoding:** `text/csv; charset=UTF-8` with UTF-8 BOM (`\xEF\xBB\xBF`).
- **Filename:** `{leads_export|leads_qa_export}_{campaign_<id>|all_campaigns}_{YYYY-MM-DD}.csv`.
- **Excel Range Text-Forcing:** `company_size` / `employee_size` / `headcount` values are formatted as `="value"` (`export.php:481–483, 502–510`) to prevent Excel from converting `1-10` into dates.
- **Empty Results:** Outputs header row only (no error).
- **2.0 Worker Fit:** Large exports (`> 2,000` rows) should be offloaded to BullMQ `exports` queue with audit logging in `audit_logs` / `lead_activity`.
