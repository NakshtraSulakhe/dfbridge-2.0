# Campaign Form Mapping — M5 Phase 0

**Source:** `../Demandflowbridge-main/modules/campaigns/campaign-create.php` (`1-120`), `campaign-edit.php`, `campaign-allocation.php`

## 1. Campaign Create / Edit Form (`campaign-create.php`)

| Legacy Field | Label | Input Type | Required | Rule / Source |
|---|---|---|---|---|
| `client_id` | Client | Select | Yes | `clients` (`id`, `client_code`, `name`); triggers `code_preview` -> `generateCampaignCode($clientCode)` (`TG-<CLIENT_CODE>-<001>`) |
| `name` | Campaign Name | Text | Yes | Trimmed `campaigns.name` |
| `status` | Status | Select | Yes | `Draft` (default), `Active`, `Live` (blocked without `campaign_forms`), `Pause`, `Complete` |
| `start_date` / `end_date` | Start / End Date | Date | No | `campaign_details.start_date`, `end_date` |
| `total_leads` | Total Leads Target | Number | No | Integer `campaign_details.total_leads` |
| `pacing_type` / `pacing_count` | Pacing Type / Count | Select / Number | No | `campaign_details.pacing_type`, `pacing_count` |
| `cpc` | CPC | Number | No | `decimal(10,2)` |
| `cpl` / `cpl_currency` | CPL / Currency | Number / Select | No | **Restricted:** stripped to `null` unless `admin`, `director`, `manager_director`, `sales_director` |
| `campaign_type` | Campaign Type | Select | No | `Email Marketing`, `MQL`, `HQL`, `Callback`, `BANT`, `Appointment Generation`, etc. |
| `delivery_format` (+ `_other`) | Delivery Format | Select + Text | No | Uses `delivery_format_other` when `Other` selected |
| `targeted_country`, `job_title`, `departments`, `seniority_levels`, `industries`, `employee_sizes`, `revenue_sizes` | Targeting Criteria | Multi-select (+ `_other`) / Text | No | `getCampaignCreateFormOptionValues()`, stored in `campaign_details` |
| `instruction` | Instructions | Textarea | No | `campaign_details.instruction` |
| `custom_label[]`, `custom_type[]`, `custom_value[]`, `custom_options[]` | Custom Specs | Repeater | No | Stored as JSON in `campaign_details.custom_fields_json` |
| `script_file`, `tal_file` (`tal_yes`), `suppression_file` (`suppression_yes`), additional files | Attachments | File Upload | No | Saved to `script_path`, `tal_path`, `suppression_path`, `campaign_additional_files` |

## 2. Campaign Allocation Form (`campaign-allocation.php`)

| Legacy Field | Label | Input Type | Target Table |
|---|---|---|---|
| `campaign_id` | Campaign | Select | Context ID |
| `team_ids[]` | Assigned Teams | Checkbox list | `team_campaigns` (transactional delete + `INSERT IGNORE`) |
| `user_ids[]` | Individual Operations Users | Checkbox list | `operations_campaign_assignments` (transactional delete + `INSERT IGNORE`) |
