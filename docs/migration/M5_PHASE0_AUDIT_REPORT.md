# M5 Phase 0 Audit Report — Campaign Management & Dynamic Forms

**Status:** Phase 0 Read-Only Legacy Inspection **COMPLETE** (Implementation **NOT STARTED**, awaiting approval).

## Summary of Findings
1. **Legacy PHP Surface:** Inspected `campaigns-manage.php`, `campaign-create.php`, `campaign-details.php`, `campaign-allocation.php`, `forms-manage.php`, `form-edit.php`, `includes/functions.php`, and `config/access/manifest.php`.
2. **MySQL Schema (`leads`):** Inspected all 16 core tables (`campaigns`: 101, `campaign_details`: 100, `campaign_forms`: 99, `forms`: 27, `form_submissions`: 27,433, `team_campaigns`: 413, `operations_campaign_assignments`: 76, `campaign_daily_targets`: 379, etc.) and all **100** dynamic `leads_*` tables (`37–66` columns).
3. **Critical Business Rules Captured:**
   - `TG-<CLIENT_CODE>-<001+>` sequential campaign code generation.
   - `Live` status requires an assigned form in `campaign_forms`.
   - Live-locked forms block structural edits and require `create_editable_copy` (`copy_nonce`).
   - `ensureCampaignLeadTable()` is strictly additive (`CREATE TABLE IF NOT EXISTS` + `ADD COLUMN ... TEXT NULL`) and preserves all historical columns.
   - `getSalesRevenueProgress()` formula (`allocated_usd`, `generated_usd`, `pending_usd`) fully mapped for M5 completion.
4. **Readiness:** M5 is ready for implementation once Phase 0 is approved.
