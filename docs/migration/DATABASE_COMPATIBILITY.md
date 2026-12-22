# Database Compatibility — DemandFlow Bridge 2.0

## 1. Legacy Schema Preservation

The existing MySQL database (`leads` / `u449458970_dfbridge.sql`) contains **216 tables**:
- **116 Core Tables** across HRMS, Sales, Clients, Vendors, Campaigns, Dynamic Forms, Leads, QA, Performance/Incentives, Revenue, DBMS, Tasks, Chat, Notifications, and Auth.
- **100 Dynamic Campaign Lead Tables** (`leads_TG_1010_001` through `leads_TG_8080_002`).
- **3 Stored Procedures:** `add_column_if_missing`, `add_index_if_missing`, `add_unique_index_if_missing`.

## 2. Key Compatibility Rules

1. **No ORM:** All queries use `mysql2/promise` with `?` parameterized placeholders via `@dfbridge/database` and `DatabaseService`.
2. **Application-Enforced Relationships:** Only 6 explicit `FOREIGN KEY` constraints exist in the legacy schema (`client_billing_profiles`, `hr_break_automation`, `hr_break_sessions`, `lead_tags` x2, `vendor_billing_profiles`). All other joins/deletes must be guarded in NestJS service transactions (`beginTransaction` / `commit` / `rollback`).
3. **Missing Primary Key:** `temp_qacom` has no primary key in the legacy dump; it must not be used for new 2.0 writes without explicit review.
4. **Dynamic Campaign Tables (`leads_<code`):** Preserved as-is. Future milestones will access them through a controlled repository with strict `^leads_[A-Za-z0-9_]+$` identifier validation.
5. **Date/Time Conventions:** Pool uses `timezone: 'Z'` (UTC). Legacy `leads` timestamps before UTC cutover will be handled with the audited `leadCreatedAtExpr` rules in Milestone 6.
6. **Non-Destructive Migrations:** New 2.0 schema additions are tracked in `schema_migrations_v2` without touching legacy tables.
