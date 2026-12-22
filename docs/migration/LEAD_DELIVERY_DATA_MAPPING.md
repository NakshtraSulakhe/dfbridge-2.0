# Lead Delivery Data Mapping (M6E Phase 0)

| Table | Key Columns | Row Count (Read-Only Baseline) | Relationship / Role |
|---|---|---|---|
| `leads` | `id`, `lead_id`, `campaign_id`, `client_id`, `qa_status`, `client_delivery_status`, `qa_comment`, `qa_client_comment`, `qa_updated_at`, `updated_at_utc` | `23,812` | Stores `Pending` (`8,119`), `Delivered` (`15,644`), `Accepted` (`30`), `Rejected` (`19`) |
| `campaign_delivery_files` | `id`, `campaign_id`, `uploader_id`, `format`, `notes`, `file_path`, `created_at`, `file_type`, `file_name`, `uploaded_by`, `uploaded_at` | `49` | Stores manual campaign delivery packages |
| `qa_audit_logs` | `id`, `lead_id`, `prev_status`, `campaign_id`, `qa_status`, `qa_comment`, `qa_client_comment`, `client_delivery_status`, `qa_reviewed_by`, `reviewed_at` | `35,741` | Tracks QA & delivery status transitions |
| `lead_activity` | `id`, `lead_id`, `actor_id`, `action`, `meta_json`, `created_at` | `117,428` | Logs `qa_updated`, `lead_tag_added`, `lead_tag_edited` |
