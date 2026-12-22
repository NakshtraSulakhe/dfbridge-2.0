# Module Dependency Matrix — DemandFlow Bridge

**Build Order:** HRMS → Attendance/Salary/Payroll → Sales Org → Sales CRM → Client Conversion → Client Directory → Campaigns → Dynamic Forms → Lead Management → QA → Performance/Incentives → Revenue/Invoices → Supporting Modules.

---

| Module | Upstream Dependencies | Downstream Dependents | Core Tables |
|---|---|---|---|
| **Auth & Access Management** | `users`, `app_settings` | All modules | `users`, `user_sessions`, `user_ip_access`, `login_attempts`, `password_resets`, `app_settings` |
| **HRMS & Employees** | Auth & Access | Attendance, Payroll, Sales, Campaigns, Leads, QA, Performance, Tasks, Chat | `users`, `user_personal_details`, `user_bank_details`, `user_documents`, `teams`, `team_members` |
| **Attendance, Leaves & Shifts** | HRMS, Holidays | Payroll, Performance (adherence & paid-leave exclusion), Break Automation | `hr_attendance_days`, `hr_attendance_states`, `hr_attendance_audit_logs`, `hr_shifts`, `hr_user_shift_assignments`, `hr_leave_requests`, `holidays`, `hr_break_automation`, `hr_break_sessions` |
| **Salary & Payroll** | HRMS, Attendance, Leaves, Performance (Incentives) | Payslips, Finance/Expenses | `hr_salary_structures`, `hr_salary_settings`, `hr_bonuses`, `hr_loans`, `hr_loan_deductions`, `hr_loan_metadata`, `hr_payslips`, `hr_payroll_month_locks`, `hr_payroll_runs`, `hr_payroll_run_items`, `hr_payroll_audit_logs` |
| **Sales Organization & CRM** | HRMS (`users` + roles) | Client Conversion, Sales Commissions, Notifications; consumes Campaign CPL progress once M3B/M3C land | `sales_manager_sdr_map`, `sales_leads`, `sales_lead_activities`, `sales_targets`, `sales_commission_settings`, `fx_rates` |
| **Client Directory** | Sales CRM (Conversion) | Campaigns, Revenue/Invoices, Client Portal, Sales Commissions | `clients`, `client_contacts`, `client_billing_profiles`, `client_sdr_map`, `sales_client_ownership` |
| **Vendors** | Auth & Access | Campaigns (`vendor_campaign_map`), Leads (`vendor_id`), Vendor Portal | `vendors`, `vendor_user_map`, `vendor_campaign_map`, `vendor_billing_profiles` |
| **Campaigns & Allocation** | Clients, HRMS/Teams | Dynamic Forms, Leads, QA, Performance, Revenue, Sales CPL Progress (`getSalesRevenueProgress()`) | `campaigns`, `campaign_details`, `campaign_metrics`, `campaign_daily_targets`, `campaign_notes`, `campaign_additional_files`, `campaign_delivery_files`, `operations_campaign_assignments`, `campaign_user_assignments`, `team_campaigns` |
| **Dynamic Form Builder** | Campaigns | Lead Entry, Bulk Upload, `leads_<code` dynamic tables (100 existing tables, `37–66` cols, Live-campaign lock) | `forms`, `form_templates`, `campaign_forms`, `form_submissions` |
| **Lead Management** | Campaigns, Dynamic Forms, HRMS, Vendors | QA, Performance, Revenue, Suppression, Notifications | `leads`, `leads_<campaign_code>`, `lead_files`, `lead_activity`, `lead_tags`, `tags`, `lead_upload_runs`, `lead_upload_rejections` |
| **QA & AI Transcription** | Leads, Campaigns, HRMS | Performance (Qualified points), Revenue (Delivered leads), Notifications | `qa_campaign_assignments`, `qa_assignment_requests`, `qa_audit_logs`, `call_transcripts`, `call_qa_analysis`, `qa_incentive_plans` |
| **Performance & Incentives** | Leads (QA Qualified), Campaigns (Type points), Attendance, Leaves | Payroll, Payouts, Recognition | `productivity_targets`, `productivity_day_snapshots`, `productivity_month_snapshots`, `productivity_month_locks`, `funneltrack_escalations`, `funneltrack_overrides`, `daily_incentive_payouts`, `incentive_*` |
| **Revenue & Invoices** | Clients, Campaigns (CPL), Leads (`Delivered`), Sales Ownership | Sales Commissions, ROI | `campaign_revenue`, `revenue_invoices`, `revenue_invoice_items`, `revenue_invoice_billto_profiles`, `revenue_invoice_settings`, `revenue_manual_expenses`, `sales_commissions` |
| **Supporting (Tasks, Chat, DBMS, Notifications, Recognition)** | HRMS, Campaigns | Cross-cutting | `tasks`, `task_*`, `chat_*`, `dbms_*`, `notifications`, `notification_*`, `recognition_announcements`, `url_previews` |
