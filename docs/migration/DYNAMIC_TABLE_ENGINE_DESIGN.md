# Dynamic Table Engine Design — Milestone 5C

- **Service:** `apps/api/src/modules/forms/dynamic-table.service.ts` (`DynamicTableService`)
- **Identifier Safety:** `assertSafeIdentifier()` validates every table and column name against `/^[A-Za-z][A-Za-z0-9_]{0,63}$/` before any SQL statement.
- **Advisory Lock Serialization:** `ensureCampaignLeadTable(campaignId, fields)` acquires `GET_LOCK('df_lead_tbl_<campaignId>', 10)` on a dedicated `mysql2/promise` pool connection and releases it in `finally`.
- **Additive-Only DDL:**
  1. Checks `INFORMATION_SCHEMA.TABLES` case-insensitively (`LOWER(TABLE_NAME) = LOWER(?)`) to preserve existing tables.
  2. Creates missing tables using the 34-column legacy base schema + 5 indexes (`idx_campaign`, `idx_created_at`, `idx_qa`, `idx_delivery`, `idx_email`).
  3. Inspects `INFORMATION_SCHEMA.COLUMNS` and adds only missing non-reserved custom fields as `TEXT NULL`.
  4. Handles concurrent `ER_DUP_FIELDNAME` (`errno === 1060`) races by verifying column presence in `INFORMATION_SCHEMA.COLUMNS`.
  5. **Never drops or renames** existing columns or tables, preserving all 100 existing `leads_*` tables (`37–66` columns) and historical rows.
