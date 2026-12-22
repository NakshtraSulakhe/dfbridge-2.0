# M7A QA Table Mapping (Actual MySQL Schema)

**Database:** `leads` (inspected read-only)

| Table | Rows | Primary Key | Key Columns |
|---|---|---|---|
| `qa_audit_logs` | `35,741` | `id` | `lead_id`, `prev_status`, `campaign_id`, `qa_status`, `qa_comment`, `qa_client_comment`, `client_delivery_status`, `qa_reviewed_by`, `reviewed_at` |
| `qa_campaign_assignments` | `0` | `id` | `campaign_id`, `user_id`, `assigned_by`, `assigned_at` |
| `qa_assignment_requests` | `1` | `id` | `requested_by`, `message`, `status`, `created_at`, `resolved_by`, `resolved_at` |
| `qa_incentive_plans` | `7` | `id` | `name`, `qa_user_ids`, `client_code`, `campaign_ids`, `apply_all_campaigns`, `frequency`, `base_target`, `base_reward`, `tiers_json`, `is_active` |
| `call_transcripts` | `1` | `id` | `recording_id`, `speaker`, `start_sec`, `end_sec`, `transcript_text`, `confidence`, `qa_comment`, `created_at` |
| `call_qa_analysis` | `1` | `recording_id` | `greeting_flag`, `pitch_flag`, `objection_flag`, `interest_level`, `remarks`, `qa_score`, `updated_by`, `updated_at`, `evaluation_timeline`, `vendor_contact_json`, `summary_json` |
| `leads` (QA cols) | `23,812` | `id` | `qa_status`, `qa_comment`, `qa_client_comment`, `qa_updated_at`, `qa_reviewed_by`, `client_delivery_status` |
