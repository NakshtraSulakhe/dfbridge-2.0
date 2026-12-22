# M7A QA Workflow Dependency Map

- **Upstream (M1–M6, Verified):**
  - `M1` Auth/RBAC (`AuthGuard`, `RolesGuard`, `PermissionsGuard`).
  - `M5` `DynamicTableService` (for syncing `leads_<campaign_code>` on QA status updates).
  - `M6` `LeadStorageService` (authenticated recording streaming), `LeadsMyService`, `dbms_audit_logs`, `lead_activity`.
- **Downstream (Future M8–M10):**
  - `M8` Performance & Incentives (`qa_incentive_plans`, `Qualified` lead counts).
  - `M9` Revenue & Client Delivery (`Qualified` + `Delivered` triggers 90-day domain suppression & billable counts).
  - `M10` Tasks (`Rework Needed` creates `'QA Task'` in `tasks`).
