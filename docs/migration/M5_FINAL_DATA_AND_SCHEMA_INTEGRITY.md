# M5 Final Data & Schema Integrity Report

**Database:** `leads` (`mysql2/promise`, zero ORM, zero destructive DDL)

## 1. Core Table Row Counts (`Delta = 0`)
- `campaigns`: `101` | `campaign_details`: `100` | `campaign_forms`: `99` | `forms`: `27` | `form_submissions`: `27,433`
- `campaign_daily_targets`: `379` | `campaign_additional_files`: `11` | `campaign_delivery_files`: `49` | `campaign_notes`: `2`
- `campaign_user_assignments`: `2` | `operations_campaign_assignments`: `76` | `team_campaigns`: `413`

## 2. Dynamic `leads_*` Table Schema, Index & Row Verification
All **100** dynamic `leads_*` tables remain intact (`37` to `66` columns). Representative read-only inspection:

| Dynamic Table | Rows | Columns | Primary Key | Secondary Indexes |
|---|---|---|---|---|
| `leads_tg_1010_001` | `42` | `44` | `id (int(11))` | `idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email` |
| `leads_tg_1070_003` | `40` | `66` | `id (int(11))` | `idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email` |
| `leads_tg_1090_002` | `0` | `37` | `id (int(11))` | `idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email` |
| `leads_tg_4040_001` | `7` | `59` | `id (int(11))` | `idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email` |
| `leads_tg_4020_007` | `1` | `44` | `id (int(11))` | `idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email` |
