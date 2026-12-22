# PHP Function Mapping — DemandFlow Bridge

**Source:** `includes/functions.php` (17,914 lines, ~500 functions), `includes/auth.php`, `includes/recognition.php`, `includes/constants.php`.

---

## 1. HRMS, Attendance, Leaves & Payroll (`includes/functions.php`)

| Function | Lines | Tables Accessed | Key Business Logic |
|---|---|---|---|
| `hrGetUserJoinDate` | 1085 | `users` | Uses `date_of_joining`, falls back to `DATE(created_at)`. |
| `hrPaidLeaveEligibilityMeta` | 1128 | `users`, `holidays` | Joining-month credit only if `> 10` working days remain in joining month; legacy hardcoded cutoff `2026-06-01` (**must be configurable policy in 2.0**). |
| `getPaidLeaveKittyForUser` | 2565 | `hr_leave_requests`, `hr_attendance_days`, `holidays` | Accrues 1 paid leave/month from `period_start` to `asOfDate`; deducts approved + future pending `Paid Leave`. |
| `hrCreateLeaveRequest` / `hrReviewLeaveRequest` | 2775, 2825 | `hr_leave_requests`, `hr_attendance_days` | Blocks leave on holidays/weekends/days with attendance activity; approval writes `Paid Leave`/`Unpaid Leave` to `hr_attendance_days`. |
| `punchIn` / `punchOut` / `startAttendanceState` / `endAttendanceState` | 1722–1928 | `hr_attendance_days`, `hr_attendance_states`, `hr_shifts` | Shift-aware attendance tracking, break state tracking (`Break`, `Lunch`, `Tea`, etc.). |
| `recomputeAttendanceDay` / `hrRunAttendanceAutoCloseScheduler` | 2157, 2102 | `hr_attendance_days`, `hr_attendance_states` | Computes working minutes, break minutes, late minutes; auto-closes open days at reset cutoff. |
| `computeSalaryStructure` / `computeMonthlyTdsEstimate` | 3107, 3084 | — | `Standard` (44% Basic, 50% HRA), `High Take-Home` (36% Basic, 40% HRA), `Compliance Heavy` (50% Basic, 50% HRA); Conveyance 1600, Medical 1250, PF 12% of Basic, PT 200, TDS slabs + 4% cess. |
| `computePayrollForUserMonth` | 3282 | `hr_salary_structures`, `hr_salary_settings`, `hr_attendance_days`, `hr_bonuses`, `hr_loans`, `hr_loan_deductions`, `productivity_*` | Prorates salary, PF, TDS by `attendanceFactor`. New joiner month prorates by `present + 0.5*half` over full-month working days. **NCNS penalty = `ncns_days * 2 * daily_salary_rate`.** Includes FunnelTrack360 incentives & loan EMIs. |
| `upsertPayslip` / `hrLockPayrollMonth` | 3516, 3259 | `hr_payslips`, `hr_payroll_month_locks` | Stores JSON payslip snapshot; locks payroll month. |

---

## 2. Sales CRM & Client Conversion (`includes/functions.php`)

| Function | Lines | Tables Accessed | Key Business Logic |
|---|---|---|---|
| `getSalesManagerForSdr` / `resolveSalesManagerAssignment` | 6510, 6555 | `sales_manager_sdr_map`, `users` | Maps SDRs to Sales Managers; validates manager roles. |
| `createSalesLead` / `updateSalesLead` / `addSalesLeadActivity` | 7421–7681 | `sales_leads`, `sales_lead_activities`, `notifications` | Prospect lifecycle, follow-up scheduling, reminder notifications. |
| `generateClientCode` | 7813 | `clients` | Format `DFB-<3_CHAR_COMPANY>-<4_DIGIT_RAND>` (fallback `DFB-CL-<hex>`), uniqueness checked. |
| `convertSalesLeadToClient` | 7833 | `sales_leads`, `clients`, `client_contacts`, `sales_client_ownership`, `sales_lead_activities` | Requires `status === 'Closed Won'`; prevents duplicates via `findDuplicateClientsByNameOrDomain`; creates client + contact + ownership; updates `sales_leads.client_id`. |
| `syncSalesCommissionForInvoice` | 7157 | `revenue_invoices`, `sales_client_ownership`, `sales_commission_settings`, `sales_commissions` | Idempotent `ON DUPLICATE KEY UPDATE` on `invoice_id`; calculates `total * (pct / 100)`; maps invoice status (`Paid` -> `paid`, `Cancelled` -> `cancelled`, else `pending`). |
| `ensureUsdInrRateForDate` | 6966 | `fx_rates` | Fetches Google Finance USD-INR, falls back to Frankfurter API. |

---

## 3. Campaigns, Dynamic Forms & Leads (`includes/functions.php`)

| Function | Lines | Tables Accessed | Key Business Logic |
|---|---|---|---|
| `generateCampaignCode` | 10864 | `campaign_details` | Generates unique campaign code scoped to `client_code` (e.g. `TG_1010_001`). |
| `createCampaignWithDetails` / `setCampaignStatus` | 11598, 10696 | `campaigns`, `campaign_details`, `campaign_delivery_files` | Blocks transition to `Live` unless a form is assigned (`getCampaignAssignedFormId()`). |
| `createOrReuseForm` / `assignFormToCampaign` | 10436, 10461 | `forms`, `campaign_forms` | Deduplicates forms by SHA-256 fingerprint of `schema_json`; triggers `ensureCampaignLeadTable()`. |
| `ensureCampaignLeadTable` / `upsertCampaignLeadRow` | 4951, 5038 | `leads_<campaign_code>` | Creates/alters dynamic per-campaign table mirroring `leads` + `TEXT NULL` columns for custom form fields. |
| `dfGetDuplicateRulesFromSchema` / `dfDuplicateValidateInput` | 6151, 6286 | `leads`, `form_submissions` | Configurable per-field `duplicate_check` & `accepted_duplicates` limit; normalizes email, domain, phone. |
| `findClientDomainSuppressionLead` | 6358 | `leads`, `campaign_details` | Checks if `company_domain` was `Delivered` for the same `client_id` within `N` days (default 90). |
| `updateLeadQuality` | 17460 | `leads`, `leads_<code`, `lead_activity`, `qa_audit_logs`, `notifications` | Updates `qa_status`, `client_delivery_status`, syncs dynamic table, logs audit + activity, notifies agent. |

---

## 4. Performance & Incentives (`FunnelTrack360`, `includes/functions.php`)

| Function | Lines | Tables Accessed | Key Business Logic |
|---|---|---|---|
| `funneltrackDefaultConfig` / `funneltrackGetConfig` | 14351, 14413 | `app_settings` (`funneltrack360.config`) | Weights (60/10/10/20), thresholds (465 min login, 90% min productivity/attendance, 10% max DQ), campaign points (`Email Marketing: 0.25`, `MQL: 1`, `HQL / Callback: 2`, `BANT: 3`, `Appointment Generation: 5`), daily & monthly slabs. |
| `funneltrackComputeDailyIncentive` | 14479 | — | Base amount (500) at 100% target + tiered per-point slabs (`100-150%`: 100/pt, `150-200%`: 200/pt, `200%+`: 300/pt). |
| `funneltrackComputeMonthlyIncentive` | 14522 | — | Slab lookup (100%: 15k .. 300%: 100k) + step bonus (+5000 per 25% above 300%). |
| `funneltrackComputeAgentPeriodPoints` | 14587 | `leads`, `campaign_details` | Counts `Qualified` leads (excluding paid-leave dates) multiplied by `campaign_type` points. |
| `saveProductivitySnapshot` / `lockProductivityMonth` | 3818, 3915 | `productivity_month_snapshots`, `productivity_day_snapshots`, `productivity_month_locks` | Persists immutable monthly/daily snapshots when month is locked. |

---

## 5. Supporting Modules (`includes/functions.php`, `includes/recognition.php`, `includes/ai/*`)

- **DBMS:** `dbmsAssignContacts`, `dbmsTransitionContactWorkflow`, `dbmsBuildExplorerWhere` (79-column `dbms_contacts` workflow).
- **Tasks:** `generateTaskCode`, `logTaskActivity`, `extractMentionUserIds`, `notifyTaskUsers`.
- **Notifications & Chat:** `createNotificationSmart` (dedup + preferences), `notifyCampaignUsers`, `dfChatAllowedPeerIdsForUser`.
- **Recognition:** `dfRecognitionCollectFeed`, `dfRecognitionDailyItems`, `dfRecognitionMonthlyItems`, `dfRecognitionBirthdayItems`, `dfRecognitionAnniversaryItems`, `dfRecognitionAutomationRun`.
- **AI Transcription:** `TranscriptRepository`, `GeminiTranscriber`, `TranscriptRuleEngine`, `TranscriptPromptBuilder`, `GeminiFormatter`.
