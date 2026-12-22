# Database Table Mapping — DemandFlow Bridge

**Source:** `../u449458970_dfbridge.sql`

- **Core Tables:** 116
- **Dynamic Campaign Lead Tables (`leads_TG_*`):** 100
- **Stored Procedures:** `add_column_if_missing`, `add_index_if_missing`, `add_unique_index_if_missing`
- **Views / Triggers:** 0 / 0
- **Explicit Foreign Keys:** Only 6 in the entire schema; all other relationships are application-enforced.

## 1. Core Tables (116)

| Table | Domain | Columns | Primary Key | Unique Keys | Indexes | Explicit FKs |
|---|---|---:|---|---|---:|---|
| `app_settings` | Core / Auth / System | 3 | `(`setting_key`)` | — | 0 | — |
| `call_qa_analysis` | QA & AI Transcription | 12 | `(`recording_id`)` | — | 0 | — |
| `call_transcripts` | QA & AI Transcription | 9 | `(`id`)` | — | 3 | — |
| `campaign_additional_files` | Campaigns | 8 | `(`id`)` | — | 2 | — |
| `campaign_daily_targets` | Campaigns | 8 | `(`id`)` | `uniq_campaign_date` (`campaign_id`,`target_date`) | 2 | — |
| `campaign_delivery_files` | Campaigns | 11 | `(`id`)` | — | 1 | — |
| `campaign_details` | Campaigns | 31 | `(`campaign_id`)` | `code` (`code`), `idx_code` (`code`) | 3 | — |
| `campaign_forms` | Campaigns | 5 | `(`campaign_id`)` | `campaign_id` (`campaign_id`) | 1 | — |
| `campaign_metrics` | Campaigns | 9 | `(`campaign_id`)` | — | 0 | — |
| `campaign_notes` | Campaigns | 9 | `(`id`)` | — | 0 | — |
| `campaign_revenue` | Campaigns | 5 | `(`campaign_id`)` | — | 0 | — |
| `campaign_user_assignments` | Campaigns | 5 | `(`id`)` | `uniq_campaign_user` (`campaign_id`,`user_id`) | 2 | — |
| `campaigns` | Campaigns | 8 | `(`id`)` | — | 0 | — |
| `chat_group_members` | Chat | 6 | `(`group_id`,`user_id`)` | — | 2 | — |
| `chat_groups` | Chat | 10 | `(`id`)` | — | 2 | — |
| `chat_message_reactions` | Chat | 4 | `(`message_id`,`user_id`,`reaction`)` | — | 2 | — |
| `chat_messages` | Chat | 20 | `(`id`)` | — | 63 | — |
| `client_billing_profiles` | Clients | 14 | `(`client_id`)` | — | 0 | ADD CONSTRAINT `client_billing_profiles_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`) ON DELETE CASCADE |
| `client_contacts` | Clients | 7 | `(`id`)` | — | 1 | — |
| `client_sdr_map` | Clients | 4 | `(`client_id`,`sdr_user_id`)` | — | 2 | — |
| `client_tags` | Clients | 2 | `(`client_id`,`tag_id`)` | — | 1 | — |
| `clients` | Clients | 11 | `(`id`)` | `client_code` (`client_code`) | 1 | — |
| `daily_incentive_payouts` | Performance & Incentives | 20 | `(`id`)` | `uniq_agent_date` (`agent_id`,`work_date`) | 4 | — |
| `dbms_assignments` | DBMS | 7 | `(`id`)` | — | 3 | — |
| `dbms_audit_logs` | DBMS | 13 | `(`id`)` | — | 3 | — |
| `dbms_batch_rows` | DBMS | 9 | `(`id`)` | — | 3 | — |
| `dbms_batches` | DBMS | 19 | `(`id`)` | — | 5 | — |
| `dbms_contact_comments` | DBMS | 7 | `(`id`)` | — | 4 | — |
| `dbms_contacts` | DBMS | 79 | `(`id`)` | `uniq_email_norm` (`email_norm`), `uniq_linkedin_norm` (`linkedin_norm`) | 31 | — |
| `dbms_intent_topic_history` | DBMS | 6 | `(`id`)` | — | 2 | — |
| `form_submissions` | Dynamic Forms | 7 | `(`id`)` | — | 4 | — |
| `form_templates` | Dynamic Forms | 5 | `(`id`)` | — | 1 | — |
| `forms` | Dynamic Forms | 6 | `(`id`)` | `fingerprint` (`fingerprint`) | 0 | — |
| `funneltrack_escalations` | Performance & Incentives | 11 | `(`id`)` | — | 3 | — |
| `funneltrack_overrides` | Performance & Incentives | 11 | `(`id`)` | `uniq_user_month_key` (`user_id`,`year`,`month`,`override_key`) | 2 | — |
| `fx_rates` | Sales CRM | 4 | `(`rate_date`)` | — | 1 | — |
| `holidays` | HRMS & Payroll | 5 | `(`id`)` | `uniq_country_date` (`country_code`,`holiday_date`) | 1 | — |
| `hr_attendance_audit_logs` | HRMS & Payroll | 13 | `(`id`)` | — | 3 | — |
| `hr_attendance_days` | HRMS & Payroll | 16 | `(`id`)` | `uniq_user_date` (`user_id`,`work_date`) | 1 | — |
| `hr_attendance_states` | HRMS & Payroll | 6 | `(`id`)` | — | 3 | — |
| `hr_bonuses` | HRMS & Payroll | 7 | `(`id`)` | — | 1 | — |
| `hr_break_automation` | HRMS & Payroll | 11 | `(`id`)` | `user_id` (`user_id`) | 0 | ADD CONSTRAINT `hr_break_automation_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE |
| `hr_break_sessions` | HRMS & Payroll | 11 | `(`id`)` | — | 2 | ADD CONSTRAINT `hr_break_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE |
| `hr_leave_requests` | HRMS & Payroll | 13 | `(`id`)` | `uniq_user_leave_date` (`user_id`,`leave_date`) | 2 | — |
| `hr_loan_deductions` | HRMS & Payroll | 7 | `(`id`)` | `uniq_loan_month` (`loan_id`,`year`,`month`) | 1 | — |
| `hr_loans` | HRMS & Payroll | 8 | `(`id`)` | — | 1 | — |
| `hr_payroll_month_locks` | HRMS & Payroll | 5 | `(`id`)` | `uniq_year_month` (`year`,`month`) | 0 | — |
| `hr_payslips` | HRMS & Payroll | 8 | `(`id`)` | `uniq_user_month` (`user_id`,`year`,`month`) | 1 | — |
| `hr_salary_settings` | HRMS & Payroll | 9 | `(`id`)` | — | 1 | — |
| `hr_salary_structures` | HRMS & Payroll | 17 | `(`id`)` | — | 2 | — |
| `hr_shifts` | HRMS & Payroll | 8 | `(`id`)` | `uniq_name` (`name`) | 0 | — |
| `hr_user_shift_assignments` | HRMS & Payroll | 5 | `(`id`)` | `uniq_user_date` (`user_id`,`effective_date`) | 2 | — |
| `incentive_beneficiaries` | Performance & Incentives | 13 | `(`id`)` | `uniq_user_method` (`user_id`,`payment_method`) | 1 | — |
| `incentive_payment_attempts` | Performance & Incentives | 14 | `(`id`)` | `uniq_idempotency_key` (`idempotency_key`) | 3 | — |
| `incentive_payout_approvals` | Performance & Incentives | 8 | `(`id`)` | — | 3 | — |
| `incentive_payout_events` | Performance & Incentives | 6 | `(`id`)` | — | 2 | — |
| `lead_activity` | Leads | 6 | `(`id`)` | — | 4 | — |
| `lead_files` | Leads | 5 | `(`id`)` | — | 2 | — |
| `lead_tags` | Leads | 4 | `(`lead_id`,`tag_id`)` | — | 1 | ADD CONSTRAINT `lead_tags_ibfk_1` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON DELETE CASCADE; ADD CONSTRAINT `lead_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE |
| `lead_upload_rejections` | Leads | 6 | `(`id`)` | — | 2 | — |
| `lead_upload_runs` | Leads | 14 | `(`id`)` | `token` (`token`) | 3 | — |
| `leads` | Leads | 48 | `(`id`)` | — | 18 | — |
| `login_attempts` | Core / Auth / System | 4 | `(`id`)` | — | 0 | — |
| `notification_digest_queue` | Notifications | 12 | `(`id`)` | — | 5 | — |
| `notification_preferences` | Notifications | 6 | `(`user_id`,`type`)` | — | 1 | — |
| `notifications` | Notifications | 15 | `(`id`)` | — | 6 | — |
| `operations_campaign_assignments` | Other | 5 | `(`id`)` | `uniq_ops_campaign_user` (`campaign_id`,`user_id`) | 3 | — |
| `password_resets` | Core / Auth / System | 9 | `(`id`)` | `uniq_selector` (`selector`) | 3 | — |
| `productivity_day_snapshots` | Performance & Incentives | 11 | `(`id`)` | `uniq_agent_date` (`agent_id`,`work_date`) | 2 | — |
| `productivity_month_locks` | Performance & Incentives | 5 | `(`id`)` | `uniq_year_month` (`year`,`month`) | 1 | — |
| `productivity_month_snapshots` | Performance & Incentives | 20 | `(`id`)` | `uniq_agent_month` (`agent_id`,`year`,`month`) | 1 | — |
| `productivity_targets` | Performance & Incentives | 12 | `(`id`)` | `uniq_agent_month` (`agent_id`,`year`,`month`) | 1 | — |
| `qa_assignment_requests` | QA & AI Transcription | 7 | `(`id`)` | — | 3 | — |
| `qa_audit_logs` | QA & AI Transcription | 10 | `(`id`)` | — | 5 | — |
| `qa_campaign_assignments` | QA & AI Transcription | 5 | `(`id`)` | `uniq_qa_campaign_user` (`campaign_id`,`user_id`) | 3 | — |
| `qa_incentive_plans` | QA & AI Transcription | 14 | `(`id`)` | — | 3 | — |
| `recognition_announcements` | Core / Auth / System | 18 | `(`id`)` | — | 3 | — |
| `revenue_invoice_billto_profiles` | Revenue & Invoicing | 10 | `(`id`)` | `uniq_user_label` (`user_id`,`label`) | 2 | — |
| `revenue_invoice_items` | Revenue & Invoicing | 7 | `(`id`)` | — | 1 | — |
| `revenue_invoice_settings` | Revenue & Invoicing | 16 | `(`user_id`)` | — | 0 | — |
| `revenue_invoices` | Revenue & Invoicing | 43 | `(`id`)` | `uniq_invoice_no` (`invoice_no`) | 7 | — |
| `revenue_manual_expenses` | Revenue & Invoicing | 11 | `(`id`)` | — | 3 | — |
| `sales_client_ownership` | Sales CRM | 6 | `(`client_id`)` | — | 3 | — |
| `sales_commission_settings` | Sales CRM | 4 | `(`user_id`)` | — | 0 | — |
| `sales_commissions` | Sales CRM | 14 | `(`id`)` | `uniq_invoice_user` (`invoice_id`,`sales_user_id`) | 3 | — |
| `sales_lead_activities` | Sales CRM | 8 | `(`id`)` | — | 3 | — |
| `sales_leads` | Sales CRM | 27 | `(`id`)` | — | 10 | — |
| `sales_manager_sdr_map` | Sales CRM | 4 | `(`id`)` | `uniq_manager_sdr` (`manager_user_id`,`sdr_user_id`) | 2 | — |
| `sales_targets` | Sales CRM | 8 | `(`id`)` | `uniq_user_month` (`user_id`,`year`,`month`) | 2 | — |
| `tags` | Core / Auth / System | 2 | `(`id`)` | `name` (`name`) | 0 | — |
| `task_activity` | Tasks | 6 | `(`id`)` | — | 2 | — |
| `task_assignees` | Tasks | 4 | `(`task_id`,`user_id`)` | — | 2 | — |
| `task_checklist_items` | Tasks | 8 | `(`id`)` | — | 2 | — |
| `task_comments` | Tasks | 5 | `(`id`)` | — | 3 | — |
| `task_deadline_alerts` | Tasks | 3 | `(`task_id`)` | — | 1 | — |
| `task_escalations` | Tasks | 6 | `(`id`)` | — | 3 | — |
| `task_files` | Tasks | 8 | `(`id`)` | — | 3 | — |
| `task_time_logs` | Tasks | 5 | `(`id`)` | — | 3 | — |
| `tasks` | Other | 32 | `(`id`)` | `uniq_task_code` (`task_code`) | 6 | — |
| `team_campaigns` | Teams | 4 | `(`team_id`,`campaign_id`)` | — | 2 | — |
| `team_members` | Teams | 5 | `(`team_id`,`user_id`)` | — | 2 | — |
| `teams` | Other | 6 | `(`id`)` | `uniq_team_name` (`team_name`) | 2 | — |
| `temp_emails` | Leads | 1 | `(`email`)` | — | 0 | — |
| `temp_qacom` | Leads | 4 | `NONE` | — | 0 | — |
| `url_previews` | Core / Auth / System | 10 | `(`url_hash`)` | — | 1 | — |
| `user_bank_details` | HRMS & Payroll | 8 | `(`user_id`)` | — | 0 | — |
| `user_documents` | HRMS & Payroll | 10 | `(`id`)` | — | 2 | — |
| `user_ip_access` | Core / Auth / System | 4 | `(`user_id`)` | — | 1 | — |
| `user_personal_details` | HRMS & Payroll | 6 | `(`user_id`)` | — | 0 | — |
| `user_presence` | Core / Auth / System | 4 | `(`user_id`)` | — | 0 | — |
| `user_sessions` | Core / Auth / System | 6 | `(`id`)` | — | 0 | — |
| `users` | Core / Auth / System | 24 | `(`id`)` | `username` (`username`), `employee_id` (`employee_id`) | 2 | — |
| `vendor_billing_profiles` | Vendors | 14 | `(`vendor_id`)` | — | 0 | ADD CONSTRAINT `vendor_billing_profiles_ibfk_1` FOREIGN KEY (`vendor_id`) REFERENCES `vendors` (`id`) ON DELETE CASCADE |
| `vendor_campaign_map` | Vendors | 7 | `(`vendor_id`,`campaign_id`)` | — | 2 | — |
| `vendor_user_map` | Vendors | 4 | `(`vendor_id`,`user_id`)` | — | 2 | — |
| `vendors` | Vendors | 14 | `(`id`)` | `vendor_code` (`vendor_code`) | 1 | — |

## 2. Dynamic Campaign Lead Tables (100)

Created dynamically by `ensureCampaignLeadTable(campaignId)` using `leads_<sanitized_campaign_code>`.
Each table mirrors core `leads` columns (`id` = `leads.id`, non-auto-increment PK) plus `TEXT NULL` columns for each custom field in the assigned form.

Tables present in dump:

`leads_TG_1010_001`, `leads_TG_1010_002`, `leads_TG_1010_003`, `leads_TG_1010_004`, `leads_TG_1010_005`, `leads_TG_1010_006`, `leads_TG_1010_007`, `leads_TG_1010_008`, `leads_TG_1010_009`, `leads_TG_1010_010`, `leads_TG_1010_011`, `leads_TG_1010_012`, `leads_TG_1010_013`, `leads_TG_1010_014`, `leads_TG_1010_015`, `leads_TG_1010_016`, `leads_TG_1010_017`, `leads_TG_1010_018`, `leads_TG_1010_019`, `leads_TG_1010_020`, `leads_TG_1010_021`, `leads_TG_1010_022`, `leads_TG_1010_023`, `leads_TG_1010_024`, `leads_TG_1010_025`, `leads_TG_1010_026`, `leads_TG_1010_027`, `leads_TG_1020_001`, `leads_TG_1020_002`, `leads_TG_1020_003`, `leads_TG_1020_004`, `leads_TG_1020_005`, `leads_TG_1020_006`, `leads_TG_1020_007`, `leads_TG_1020_008`, `leads_TG_1020_009`, `leads_TG_1020_010`, `leads_TG_1020_012`, `leads_TG_1020_013`, `leads_TG_1020_014`, `leads_TG_1020_015`, `leads_TG_1020_016`, `leads_TG_1020_017`, `leads_TG_1020_018`, `leads_TG_1020_019`, `leads_TG_1030_001`, `leads_TG_1030_002`, `leads_TG_1030_003`, `leads_TG_1030_004`, `leads_TG_1030_005`, `leads_TG_1030_006`, `leads_TG_1030_007`, `leads_TG_1030_008`, `leads_TG_1030_009`, `leads_TG_1030_010`, `leads_TG_1030_011`, `leads_TG_1030_012`, `leads_TG_1030_013`, `leads_TG_1030_014`, `leads_TG_1030_015`, `leads_TG_1030_016`, `leads_TG_1040_001`, `leads_TG_1040_002`, `leads_TG_1050_001`, `leads_TG_1050_002`, `leads_TG_1050_003`, `leads_TG_1050_004`, `leads_TG_1050_005`, `leads_TG_1050_006`, `leads_TG_1050_007`, `leads_TG_1050_008`, `leads_TG_1050_009`, `leads_TG_1050_010`, `leads_TG_1050_011`, `leads_TG_1060_001`, `leads_TG_1070_001`, `leads_TG_1070_002`, `leads_TG_1070_003`, `leads_TG_1070_004`, `leads_TG_1070_005`, `leads_TG_1080_001`, `leads_TG_1080_002`, `leads_TG_1090_001`, `leads_TG_1090_002`, `leads_TG_1090_003`, `leads_TG_2011_001`, `leads_TG_2012_001`, `leads_TG_4010_001`, `leads_TG_4010_003`, `leads_TG_4020_001`, `leads_TG_4020_002`, `leads_TG_4020_004`, `leads_TG_4020_005`, `leads_TG_4020_006`, `leads_TG_4020_007`, `leads_TG_4040_001`, `leads_TG_7015_001`, `leads_TG_8010_001`, `leads_TG_8080_001`, `leads_TG_8080_002`
