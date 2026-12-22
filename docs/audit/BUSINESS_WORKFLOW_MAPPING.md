# Business Workflow Mapping — DemandFlow Bridge

**Source:** `includes/functions.php`, `includes/auth.php`, `tools/transcript_worker.php`

---

## 1. HRMS Onboarding & Leave/Payroll Workflow

1. **Employee Creation:** Central record in `users` (+ `user_personal_details`, `user_bank_details`, `user_documents`), assigned `employee_id`, `role`, `department`, `designation`, `date_of_joining`, `shift`.
2. **Attendance:** `punchIn()` creates/updates `hr_attendance_days` (shift-aware `late_minutes`). Break states (`Break`, `Lunch`, etc.) tracked in `hr_attendance_states`. `recomputeAttendanceDay()` calculates `working_minutes`, `break_minutes`, `overtime_minutes`. Open days auto-closed by scheduler (`hrRunAttendanceAutoCloseScheduler()`).
3. **Leave Eligibility & Approval:**
   - Legacy rule: `> 10` working days remaining in joining month grants joining-month credit; hardcoded `2026-06-01` cutoff (to be externalized to configurable policy in 2.0).
   - 1 paid leave accrued/month. On approval (`hrReviewLeaveRequest()`), `hr_attendance_days` is updated to `Paid Leave` or `Unpaid Leave` (blocked if attendance activity exists).
4. **Payroll (`computePayrollForUserMonth()`):**
   - Pulls `hr_salary_structures` (or `hr_salary_settings`), attendance summary, paid/unpaid/NCNS days, FunnelTrack360/daily incentives, `hr_bonuses`, `hr_loans` (with `hr_loan_metadata`).
   - New joiners prorated by `present + 0.5*half` over full-month working days; standard employees by `present + paid_leave + 0.5*half`.
   - **NCNS penalty:** `2 * daily_salary_rate` per NCNS day.
   - Workflow runs in `hr_payroll_runs` / `hr_payroll_run_items` (`CALCULATED` -> `UNDER_REVIEW` -> `APPROVED` -> `FINALIZED`), logs `hr_payroll_audit_logs`, records `hr_loan_deductions`, generates JSON snapshot in `hr_payslips` (plus `%PDF-1.4` download), and locks month in `hr_payroll_month_locks`.

---

## 2. Sales CRM → Client Conversion → Campaigns → Forms

1. **Sales Hierarchy:** `sales_manager_sdr_map` maps SDRs to Sales Managers; `sales_targets` stores monthly new-account and revenue targets; `sales_commission_settings` stores commission %.
   - *Campaign CPL Progress (`getSalesRevenueProgress()`, implemented & verified in M5E via `GET /api/v1/sales/revenue-progress`):* Computes scoped `allocatedUsd` (`SUM(cplUsd * total_leads)`), `generatedUsd` (`SUM(cplUsd * (approved + rejected))` from `leads`), and `pendingUsd` (`max(0, allocatedUsd - generatedUsd)`), converting `INR` CPL via latest `fx_rates.usd_inr`.
2. **Prospecting:** SDR creates `sales_leads`, logs `sales_lead_activities` with `next_follow_up_at`, receives overdue/reminder notifications.
3. **Closed Won → Client Conversion (`convertSalesLeadToClient()`):**
   - Requires `status = 'Closed Won'` and no duplicate client name/domain.
   - Generates unique `client_code` (`DFB-<3CHAR>-<4DIGIT>`).
   - Inserts `clients`, `client_contacts`, `sales_client_ownership`, updates `sales_leads.client_id`.
4. **Campaign Lifecycle (M5 Phase 0 Audited):**
   - Created under a `client_id` / `client_code` (`campaigns` + `campaign_details`), generates `campaign_code` (`TG-<CLIENT_CODE>-<001+>` via `generateCampaignCode()`).
   - Starts in `Draft`. Cannot transition to `Live` (`setCampaignStatus()`) until a form is assigned (`campaign_forms`).
   - Assigning a form (`assignFormToCampaign()`) triggers `ensureCampaignLeadTable()` to create/additively alter `leads_<campaign_code>` (`34` base cols + `TEXT NULL` custom fields; never drops columns). Live-assigned forms lock structural edits (`form-edit.php`).
   - Campaign allocated via `operations_campaign_assignments`, `qa_campaign_assignments`, `team_campaigns`, `campaign_user_assignments`, and `campaign_daily_targets`.

---

## 3. Lead Entry → Suppression → QA → AI Transcription → Delivery

1. **Lead Entry (M6A Verified) / My Leads, Details & Editing (M6B Verified) / Duplicate & Suppression (M6C Verified) / Bulk Upload (M6D+):**
   - Loads `forms.schema_json` for the campaign; normalizes `cf[key]` aliases and enforces `valueInAllowedOptions()`.
   - Validates required fields, per-field duplicate limits (`dfDuplicateValidateInput()`), and client-level 90-day `Delivered` domain suppression (`findClientDomainSuppressionLead()`).
   - Writes to `leads` (`LD<YYYYMMDD><6HEX>`), `form_submissions`, `lead_files`, `lead_activity`, and `leads_<campaign_code>` (`upsertCampaignLeadRow()`). Bulk imports track runs/rejections in `lead_upload_runs` / `lead_upload_rejections` (BullMQ `lead-imports` in 2.0).
2. **Recording & AI Transcription:**
   - Uploading audio inserts `lead_files` and queues `call_transcripts` (`status = 'pending'`).
   - Background worker runs 3 stages: Gemini Transcription -> Deterministic `TranscriptRuleEngine` -> Gemini Formatting.
3. **QA Audit (`updateLeadQuality()`):**
   - QA reviews lead, recording, and editable transcript (`final_transcript`).
   - Updates `qa_status` (`Qualified`, `Disqualified`, `Rework Needed`, `Duplicate/Supp`, etc.) and `client_delivery_status` (`Pending`, `Delivered`, `Accepted`, `Rejected`).
   - Syncs `leads_<campaign_code>`, logs `qa_audit_logs` & `lead_activity`, notifies agent.

---

## 4. Performance, Incentives, Revenue & Commissions

1. **Performance (`FunnelTrack360`):**
   - `Qualified` leads (excluding paid-leave dates) earn points by `campaign_type` (`Email Marketing: 0.25`, `MQL: 1`, `HQL / Callback: 2`, `BANT: 3`, `Appointment Generation: 5`).
   - Daily & monthly incentives computed against `productivity_targets` using configurable slabs, adherence, quality, and `funneltrack_escalations`.
   - Month lock (`productivity_month_locks`) freezes `productivity_month_snapshots` & `productivity_day_snapshots`.
2. **Revenue & Sales Commissions:**
   - `revenue_invoices` & `revenue_invoice_items` bill `Delivered` leads * `CPL` using `revenue_invoice_billto_profiles`.
   - `syncSalesCommissionForInvoice()` idempotently upserts `sales_commissions` (keyed by `invoice_id`) using `sales_client_ownership` and `sales_commission_settings`.
