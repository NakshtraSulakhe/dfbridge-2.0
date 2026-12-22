# M6E Database & Data Integrity Audit (Phase 0)

Read-only baseline inspection of MySQL `leads` database (`0` DDL or DML changes performed):

- `leads`: `23,812` rows (`client_delivery_status`: `Pending=8119`, `Delivered=15644`, `Accepted=30`, `Rejected=19`)
- `campaign_delivery_files`: `49` rows
- `form_submissions`: `27,433` rows
- `lead_files`: `19,383` rows
- `lead_activity`: `117,428` rows
- `qa_audit_logs`: `35,741` rows
- `lead_upload_runs`: `262` rows
- `lead_upload_rejections`: `2,398` rows
- Dynamic `leads_<campaign_code>` tables: `100` existing tables preserved intact.

No separate `webhook_logs` or `api_keys` table exists in legacy MySQL; if external API keys or webhook audit logs are introduced in M6E, they must be added via reviewed, additive, versioned SQL migrations.
