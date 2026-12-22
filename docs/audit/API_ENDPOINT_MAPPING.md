# API Endpoint Mapping — DemandFlow Bridge

**Source:** `api/` and `api/v1/` (48 files), plus AJAX/endpoint files in `modules/`.

---

## 1. Core REST / JSON Endpoints (`api/` & `api/v1/`)

| Legacy Endpoint | Method(s) | Auth Mechanism | Purpose & Target NestJS Controller |
|---|---|---|---|
| `api/get_clients.php` | GET | `requireLogin()` + role/scope | Client directory lookup/search -> `ClientsController` |
| `api/get_client_campaigns.php` | GET | Session | Campaigns for a client -> `CampaignsController` |
| `api/get_lead.php` | GET | `requireLogin()` + `canUserAccessLead()` | Single lead detail + form submission -> `LeadsController` |
| `api/get_leads.php` | GET | Session | Lead list/search -> `LeadsController` |
| `api/get_recording.php` | GET | `requireLogin()` + `canUserAccessLead()` | Stream audio recording -> `FilesController` / `LeadsController` |
| `api/v1/clients.php` | GET | Wrapper | Clients API v1 -> `ClientsController` |
| `api/v1/lead.php` | GET | Wrapper | Lead API v1 -> `LeadsController` |
| `api/v1/qa_audits.php` | GET/POST | Wrapper | QA audits API v1 -> `QaController` |
| `api/v1/campaign_daily_targets.php` | GET/POST | `requireLogin()` + permission | Campaign daily target CRUD -> `CampaignsController` |
| `api/v1/slides_analytics.php` | GET | `requireLogin()` + permission | Executive slides & analytics (2,277 lines) -> `AnalyticsController` |
| `api/v1/webhook_lead.php` | POST | `WEBHOOK_SECRET_KEY` (header/query) | External CRM lead upsert webhook -> `WebhooksController` |

---

## 2. Incentives & Payouts API (`api/v1/incentives/` & `api/v1/qa-incentives/`)

Auth handled by `api/v1/incentives/lib/authentication.php` & `authorization.php`.

| Legacy Endpoint | Purpose | Target NestJS Module |
|---|---|---|
| `api/v1/incentives/preview.php` | Preview daily incentive calculation | `PerformanceModule` |
| `api/v1/incentives/daily.php` | Get daily incentive records | `PerformanceModule` |
| `api/v1/incentives/settle.php` | Settle daily incentives | `PerformanceModule` |
| `api/v1/incentives/approve.php` | Approve incentive payouts | `PerformanceModule` |
| `api/v1/incentives/disburse.php` | Trigger payout disbursement | `PerformanceModule` + BullMQ |
| `api/v1/incentives/status.php` | Check payout status | `PerformanceModule` |
| `api/v1/incentives/history.php` | Incentive payout history | `PerformanceModule` |
| `api/v1/incentives/report.php` | Incentive payout report | `PerformanceModule` |
| `api/v1/incentives/beneficiaries.php` | Manage payout beneficiaries (bank/UPI) | `PerformanceModule` |
| `api/v1/incentives/webhook.php` | Payment provider webhook (RazorpayX/Cashfree) | `WebhooksController` |
| `api/v1/incentives/qa_daily.php` | QA daily incentive calculation | `QaModule` / `PerformanceModule` |
| `api/v1/qa-incentives/plans.php` | QA incentive plan CRUD | `QaModule` |
| `api/v1/qa-incentives/calculate.php` | Calculate QA incentives | `QaModule` |
| `api/v1/slides/*.php` | Slide 1–5, forms, qa_audits, qa_incentives, recognition | `AnalyticsController` |

---

## 3. Module AJAX / Cron Endpoints (`modules/*`)

- **HR:** `attendance-auto-close-cron.php` (token), `break-automation-cron.php` (CLI/cron), `break-countdown-ajax.php`, `break-override-ajax.php`, `attendance-export.php`, `attendance-monthly-export.php`, `payroll-export.php`, `payslip-pdf.php`.
- **Sales:** `check-duplicate.php`, `activity.php`, `fx-sync-cron.php` (token).
- **Campaigns & Forms:** `campaign-delete.php`, `campaign-form-options-source.php`, `campaigns-export.php`, `forms/get_campaign_form.php`.
- **Leads & QA:** `leads/check_duplicates.php`, `leads/get_lead_details.php`, `leads/export.php`, `qa/action.php`, `qa/transcript_action.php`.
- **Chat & Notifications:** `chat/chat-{send,fetch,list,list-users,groups,group-members,presence,delete}.php`, `notifications/{poll,mark-read,mark-read-ajax,digest-run}.php`.
- **Tasks & Files & Admin:** `tasks/api.php`, `tasks/deadline-run.php`, `files/download.php`, `admin/recognition-automation-cron.php` (token), `dashboard/banners-ajax.php`.
