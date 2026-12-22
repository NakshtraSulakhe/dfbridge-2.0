# Project Inventory — DemandFlow Bridge (Legacy PHP)

**Audit Source:** `../Demandflowbridge-main` and `../u449458970_dfbridge.sql`  
**Audit Date:** 2026-12-18  
**Status:** Read-only discovery complete (PHP source untouched).

---

## 1. High-Level Metrics

| Category | Count / Size | Notes |
|---|---|---|
| Total Source Files (excl. `storage/`, `tmp/`) | 286 files | PHP, JS, CSS, JSON, Markdown, SVG/PNG |
| `includes/functions.php` | 17,914 lines (~754 KB) | ~500+ shared procedural functions & DDL |
| `includes/auth.php` | 1,600 lines (~69 KB) | Session, login rate-limit, IP policy, RBAC |
| `includes/recognition.php` | 1,745 lines (~68 KB) | Recognition feed, announcements, cron |
| `includes/ai/` | 7 files | Gemini transcription, formatting, rule engine |
| `api/` & `api/v1/` | 48 files | REST/AJAX, webhooks, incentives, slides |
| `modules/` | 147 files | 17 domain directories |
| `config/` | 4 files | `config.php`, `database.php`, `access/manifest.php`, `access/navigation.php` |
| MySQL Tables (`u449458970_dfbridge.sql`) | 216 tables | 116 core tables + 100 `leads_TG_*` dynamic tables |
| Stored Procedures | 3 | `add_column_if_missing`, `add_index_if_missing`, `add_unique_index_if_missing` |
| Views / Triggers | 0 / 0 | None in SQL dump |

---

## 2. Directory Structure Inventory

### 2.1 Root Files
- `index.php` — Role-based & permission-based landing router (redirects to role dashboard or `modules/auth/login`).
- `.htaccess` — Apache rewrite rules & security headers.
- `install.php` — Initial setup helper.
- `access-settings-import.json` — Exported/default access control configuration.
- `check_columns.php`, `debug_exact_counts.php`, `debug_lead_ids.php` — Diagnostic/debug scripts.

### 2.2 `config/`
- `config/config.php` — `DB_HOST`, `DB_NAME` (`leads`), `DB_USER`, `DB_PASS`, `APP_NAME`, `APP_URL`, `APP_DEBUG`, `SESSION_SECURE`, `SESSION_HTTPONLY`.
- `config/database.php` — Singleton `mysqli` connection (`getDbConnection()`), `utf8mb4`, `MYSQLI_REPORT_OFF`.
- `config/access/manifest.php` — 67 permission keys + 125 route/endpoint regex matchers with `legacy_permissions` and `resource_type`.
- `config/access/navigation.php` — 15 top-level navigation menus (`dashboard`, `analytics`, `vendor_portal`, `client_portal`, `sales`, `directories`, `campaigns`, `leads`, `tasks`, `performance`, `dbms`, `qa`, `hr`, `revenue`, `communication`, `system`).

### 2.3 `includes/`
- `includes/auth.php` — Session management (900s idle timeout, 15-min regen), duplicate POST guard (15s), IP allowlist (`user_ip_access`), brute-force lockout (`login_attempts`), RBAC engine.
- `includes/constants.php` — Role map, QA statuses (`Pending`, `TBD`, `In Progress`, `Qualified`, `Disqualified`, `Rework Needed`, `Reopened`, `Rectified`, `Duplicate/Supp`), Client Delivery statuses (`Pending`, `Delivered`, `Accepted`, `Rejected`, `TBD(To be discussed)`, `In Progress`), normalization helpers.
- `includes/functions.php` — Monolithic business logic & schema migration library.
- `includes/recognition.php` — Daily/Monthly top performers, birthdays, work anniversaries, achievement banners, company announcements.
- `includes/hr-ui.php`, `includes/navbar.php` — Shared UI helpers.
- `includes/layout/` — `app_start.php`, `app_end.php`, `auth_start.php`, `auth_end.php`, `sidebar.php`, `topbar.php`.
- `includes/ai/` — `AIConfig.php`, `GeminiClient.php`, `GeminiTranscriber.php`, `GeminiFormatter.php`, `TranscriptPromptBuilder.php`, `TranscriptRepository.php`, `TranscriptRuleEngine.php`.

### 2.4 `modules/` (17 Subdirectories, 147 Files)

| Module | File Count | Key Screens / Scripts |
|---|---|---|
| `admin/` | 12 | `access-management.php`, `settings.php`, `team-management.php`, `db-diagnostics.php`, `data-reset.php`, `recognition-run.php`, `recognition-automation-cron.php`, `setup.php`, `analytics/{agents,campaigns,dbms,sales}.php` |
| `auth/` | 7 | `login.php`, `logout.php`, `register.php`, `reset-password.php`, `change-password.php`, `access-denied.php`, `ip-restricted.php` |
| `campaigns/` | 12 | `campaign-dashboard.php`, `campaigns-manage.php`, `campaign-create.php`, `campaign-edit.php`, `campaign-details.php`, `campaign-allocation.php`, `campaign-delivery.php`, `campaign-leads.php`, `campaign-assign-sdr.php`, `campaign-delete.php`, `campaign-form-options-source.php`, `campaigns-export.php` |
| `chat/` | 10 | `chat.php`, `chat-send.php`, `chat-fetch.php`, `chat-list.php`, `chat-list-users.php`, `chat-groups.php`, `chat-group-members.php`, `chat-presence.php`, `chat-delete.php` |
| `clients/` | 7 | `clients.php`, `client-users.php`, `client-campaigns.php`, `client-campaign-details.php`, `client-leads.php`, `client-lead-details.php`, `client-billing.php` |
| `dashboard/` | 16 | `admin-dashboard.php`, `operations-dashboard.php`, `agent-dashboard.php`, `qa-dashboard.php`, `sales-dashboard.php`, `client-dashboard.php`, `vendor-dashboard.php`, `email-marketing-dashboard.php`, `form-filler-dashboard.php`, `qa.php`, `qa-audit.php`, `qa-assign.php`, `qa-action.php`, `qa-request-assignment.php`, `banners-ajax.php` |
| `dbms/` | 10 | `dashboard.php`, `upload.php`, `explorer.php`, `assignments.php`, `my.php`, `research.php`, `cdqa.php`, `batch.php`, `view.php`, `export.php` |
| `files/` | 1 | `download.php` (signed/authorized file proxy) |
| `forms/` | 3 | `forms-manage.php`, `form-edit.php`, `get_campaign_form.php` |
| `hr/` | 20 | `hr-dashboard.php`, `attendance.php`, `attendance-admin.php`, `attendance-auto-close-cron.php`, `attendance-export.php`, `attendance-monthly-report.php`, `attendance-monthly-export.php`, `shifts.php`, `paid-leaves.php`, `salary-setup.php`, `bonus-loans.php`, `payroll.php`, `payroll-export.php`, `payslips.php`, `payslip-view.php`, `payslip-pdf.php`, `break-automation.php`, `break-automation-cron.php`, `break-countdown-ajax.php`, `break-override-ajax.php` |
| `leads/` | 11 | `agent.php`, `my-leads.php`, `form-filler.php`, `email-leads.php`, `bulk-upload.php`, `leads-edit.php`, `lead-details.php`, `get_lead_details.php`, `leads-purge.php`, `export.php`, `check_duplicates.php` |
| `notifications/` | 6 | `notifications.php`, `preferences.php`, `poll.php`, `mark-read.php`, `mark-read-ajax.php`, `digest-run.php` |
| `performance/` | 5 | `dashboard.php`, `detail.php`, `team.php`, `reports.php`, `admin.php` |
| `qa/` | 6 | `dashboard.php`, `audit.php`, `assignments.php`, `request-assignment.php`, `action.php`, `transcript_action.php` |
| `revenue/` | 9 | `revenue-dashboard.php`, `revenue.php`, `invoices.php`, `invoice-edit.php`, `invoice-view.php`, `invoice-pdf.php`, `billto-templates.php`, `expenses.php`, `agent-roi.php` |
| `sales/` | 11 | `dashboard.php`, `leads.php`, `lead-create.php`, `lead-view.php`, `accounts.php`, `account-create.php`, `targets.php`, `manager-map.php`, `activity.php`, `check-duplicate.php`, `fx-sync-cron.php` |
| `tasks/` | 6 | `tasks.php`, `task-create.php`, `task-view.php`, `reports.php`, `api.php`, `deadline-run.php` |
| `users/` | 2 | `manage-users.php`, `profile.php` |
| `vendors/` | 7 | `vendors.php`, `vendor-users.php`, `vendor-campaigns.php`, `vendor-campaign-details.php`, `vendor-leads.php`, `vendor-revenue.php`, `vendor-billing.php` |

### 2.5 `tools/` & `assets/`
- `tools/transcript_worker.php` — CLI cron worker for Gemini audio transcription & formatting.
- `assets/css/` — `app.css` (168 KB), `custom.css`, `hr.css`, `metis.css`, `tables.css`.
- `assets/js/metis.js` — Sidebar/menu JS.
- `assets/images/logos/` — Brand logos & invoice stamp.
