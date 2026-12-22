# Sales Form Mapping — Phase 0

## 1. Prospect Intake & Edit Form (`lead-create.php` / `lead-view.php`)

| Legacy Field | Legacy Label | Input Type | Required | Options / Source | New Component | Parity |
|---|---|---|---|---|---|---|
| `company_name` | Company Name | Text | Yes | Free text (max 200) | `Input` | Exact |
| `website` | Company Website / Domain | Text | No | Extracts `website_domain` | `Input` | Exact |
| `industry` | Industry | Text | No | Free text (max 120) | `Input` | Exact |
| `company_size` | Company Size | Text | No | Placeholder `1-10, 11-50, 51-200...` | `Input` | Exact |
| `country` | Country | Text | No | Free text (max 120) | `Input` | Exact |
| `contact_name` | Contact Person Name | Text | No | Free text (max 180) | `Input` | Exact |
| `contact_job_title` | Job Title | Text | No | Free text (max 120) | `Input` | Exact |
| `linkedin_url` | LinkedIn Profile | Text | No | URL string | `Input` | Exact |
| `contact_email` | Email | Email | No | Extracts `contact_email_domain` | `Input` | Exact |
| `contact_phone` | Phone | Text | No | Free text (max 50) | `Input` | Exact |
| `owner_id` | Lead Owner | Disabled Text | Auto | Current user on create | `Input` (disabled) | Exact |
| `sales_manager_id` | Sales Manager | Select / Locked | Conditional | `users` (`sales_manager`, `sales_director`); locked for SDR (`getSalesManagerForSdr`) & Sales Manager (`self`) | `Select` / `Input` | Exact |
| `lead_source` | Lead Source | Select | Yes | `Manual Outreach`, `LinkedIn`, `Referral`, `Event`, `Website`, `Other` | `Select` | Exact |
| `status` | Current Status | Select | Yes | `New`, `Contacted`, `Follow-up Required`, `Meeting Scheduled`, `Proposal Sent`, `Negotiation`, `Closed Won`, `Closed Lost` | `Select` | Exact |
| `priority` | Priority | Select | Yes | `Low`, `Normal`, `High`, `Urgent` | `Select` | Exact |
| `next_follow_up_at` | Next Follow-up (optional) | Datetime | No | `datetime-local` | `Input` (`datetime-local`) | Exact |
| `expected_opportunity_size` | Expected Opportunity Size (optional) | Number | No | Decimal `(12,2)` | `Input` (`number`) | Exact |
| `notes` | Notes | Textarea | No | Free text | `Textarea` | Exact |

## 2. Manager ↔ SDR Mapping Form (`manager-map.php`)

| Legacy Field | Legacy Label | Input Type | Required | Options / Source | New Component | Parity |
|---|---|---|---|---|---|---|
| `manager_user_id` | Sales Manager | Hidden/Card ID | Yes | `users WHERE role = 'sales_manager'` (plus `sales_director` support) | Card / Select | Exact |
| `sdr_user_ids[]` | Assigned SDRs | Checkbox list | No | `users WHERE role = 'sdr'` | `Checkbox` | Exact |

## 3. Monthly Targets & Commission Form (`targets.php`)

| Legacy Field | Legacy Label | Input Type | Required | Options / Source | New Component | Parity |
|---|---|---|---|---|---|---|
| `month` | Month (`YYYY-MM`) | Month Picker | Yes | Defaults to current month | `Input` (`month`) | Exact |
| `target_new_accounts[uid]` | New Accounts Target | Number | Yes | Integer `>= 0` per assignable user | `Input` (`number`) | Exact |
| `target_revenue_usd[uid]` | Revenue Target (USD) | Number | Yes | Decimal `>= 0` per assignable user | `Input` (`number`) | Exact |
| `commission_percent[uid]` | Commission % | Number | Yes | `0.00 – 100.00` (`sales_commission_settings`) | `Input` (`number`) | Exact |
