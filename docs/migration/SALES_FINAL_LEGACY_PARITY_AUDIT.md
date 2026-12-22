# Sales Final Legacy Parity Audit — Milestone 3A

**Legacy Reference:** `../Demandflowbridge-main/includes/functions.php` & `../Demandflowbridge-main/modules/sales/*`  
**New Implementation:** `apps/api/src/modules/sales/*` & `apps/web/src/app/sales/*`

---

## 1. Prospect Intake Form (18 Fields — `lead-create.php` vs `/sales/prospects/new`)

| # | Legacy Field | Legacy Label | Tab / Section | Input Type | Required | Default / Options | New Component | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | `company_name` | Company Name | Company | Text | Yes | Trim, max 200 | `Input` | **VERIFIED** |
| 2 | `website` | Company Website / Domain | Company | Text | No | Extracts `website_domain` | `Input` | **VERIFIED** |
| 3 | `industry` | Industry | Company | Text | No | Free text, max 120 | `Input` | **VERIFIED** |
| 4 | `company_size` | Company Size | Company | Text | No | Placeholder `1-10, 11-50, 51-200...` | `Input` | **VERIFIED** |
| 5 | `country` | Country | Company | Text | No | Free text, max 120 | `Input` | **VERIFIED** |
| 6 | `contact_name` | Contact Person Name | Contact | Text | No | Free text, max 180 | `Input` | **VERIFIED** |
| 7 | `contact_job_title` | Job Title | Contact | Text | No | Free text, max 120 | `Input` | **VERIFIED** |
| 8 | `linkedin_url` | LinkedIn Profile | Contact | Text | No | URL string, max 255 | `Input` | **VERIFIED** |
| 9 | `contact_email` | Email | Contact | Email | No | Extracts `contact_email_domain` | `Input` | **VERIFIED** |
| 10 | `contact_phone` | Phone | Contact | Text | No | Free text, max 50 | `Input` | **VERIFIED** |
| 11 | `owner_id` | Lead Owner | Pipeline | Disabled Text | Auto | Current user on create | `Input` (`disabled`) | **VERIFIED** |
| 12 | `sales_manager_id` | Sales Manager | Pipeline | Select / Locked | Conditional | `users` (`sales_manager`, `sales_director`); locked for SDR via `getSalesManagerForSdr()` | `Select` / `Input` | **VERIFIED** |
| 13 | `lead_source` | Lead Source | Pipeline | Select | Yes | 6 legacy options (`Manual Outreach` default) | `Select` | **VERIFIED** |
| 14 | `status` | Current Status | Pipeline | Select | Yes | 8 legacy options (`New` default) | `Select` | **VERIFIED** |
| 15 | `priority` | Priority | Pipeline | Select | Yes | 4 legacy options (`Normal` default) | `Select` | **VERIFIED** |
| 16 | `next_follow_up_at` | Next Follow-up (optional) | Pipeline | Datetime | No | `datetime-local` | `Input` (`datetime-local`) | **VERIFIED** |
| 17 | `expected_opportunity_size` | Expected Opportunity Size (optional) | Pipeline | Number | No | Decimal `(12,2)` | `Input` (`number`) | **VERIFIED** |
| 18 | `notes` | Notes | Pipeline | Textarea | No | Free text, max 5000 | `Textarea` | **VERIFIED** |

Outreach quick-action presets (`Called`, `Emailed`, `LinkedIn`, `No Answer`, `Meeting`) and live Summary panel are **VERIFIED**.

---

## 2. Prospect Listing Table (`leads.php` vs `/sales/prospects`)

| Legacy Column / Feature | Label / Behavior | New Implementation | Status |
|---|---|---|---|
| Col 1 | Company (+ website subline) | `Link` to `/sales/prospects/[id]` + `website` | **VERIFIED** |
| Col 2 | Status | `StatusBadge` (8 legacy statuses) | **VERIFIED** |
| Col 3 | Priority | `Badge` (Urgent/High/Normal/Low) | **VERIFIED** |
| Col 4 | Owner | `ownerName` | **VERIFIED** |
| Col 5 | Manager / Director | `managerName` | **VERIFIED** |
| Col 6 | Next Follow-up | `nextFollowUpAt` | **VERIFIED** |
| Col 7 | Last Touch | `lastActivityAt` | **VERIFIED** |
| Col 8 | Last Note | `lastComment` (truncated) | **VERIFIED** |
| Col 9 | Updated | `updatedAt` | **VERIFIED** |
| Col 10 | Actions | View/Open action | **VERIFIED** |
| Search & Filters | `q`, `status` (All + 8), `priority` (All + 4), `due` (All, Overdue, Due Today, Upcoming) | 4-control toolbar + server-side parameterized SQL | **VERIFIED** |
| Pagination & States | `perPage = 25`, Loading / Error / Empty states, Check Duplicate modal | Implemented with `ft-table-wrap` horizontal scroll | **VERIFIED** |

---

## 3. Duplicate Detection (`findDuplicateSalesLeads()` vs `ProspectsService.findDuplicates()`)

During the audit, `ProspectsService.findDuplicates()` was aligned to match legacy `findDuplicateSalesLeads()` (`functions.php:6384`):
- `company_name`: `sl.company_name LIKE CONCAT('%', ?, '%')` (trimmed, case-insensitive substring match) — **VERIFIED**
- `website_domain`: `sl.website_domain = ?` via `extractDomain()` — **VERIFIED**
- `contact_email`: `sl.contact_email_domain = ? OR LOWER(sl.contact_email) = ?` via `extractDomain()` + lowercase email — **VERIFIED**
- `linkedin_url`: `LOWER(sl.linkedin_url) = LOWER(?)` (trimmed) — **VERIFIED**
- Out-of-scope duplicate protection: global check across `sales_leads` prevents cross-SDR duplicates — **VERIFIED**

---

## 4. Sales Targets & Dashboard (`targets.php` / `index.php`)

- **Dashboard (`/sales`, `GET /api/v1/sales/dashboard`):** Scoped pipeline stage counts & values, `overdueCount`, `dueTodayCount`, `recentProspects` — **VERIFIED**.
- **Targets (`/sales/targets`, `GET/POST /api/v1/sales/targets`):** `sales_targets` (`target_new_accounts`, `target_revenue_usd`), `sales_commission_settings` (`commission_percent`), `fx_rates` (`usd_inr`), `sales_client_ownership` actuals, `revenue_invoices` (`Paid`), `sales_commissions` (`paid`) — **VERIFIED**.
- **Campaign CPL Revenue Progress (`getSalesRevenueProgress()`):** Legacy `targets.php` also displays `allocated_usd` / `generated_usd` derived from `campaigns`, `campaign_details`, and dynamic `leads_<code` tables. **Status: PARTIAL** (deferred by design to Campaign Management / Revenue milestones; no campaign/lead tables modified or invented in M3A).
