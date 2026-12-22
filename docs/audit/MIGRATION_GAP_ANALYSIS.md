# Migration Gap Analysis — DemandFlow Bridge 1.0 (PHP) → 2.0 (Next.js + NestJS)

---

## 1. Root Causes of Legacy Production Issues

| Legacy Symptom | Root Cause Found in Audit | 2.0 Architectural Fix |
|---|---|---|
| **Database connection interruptions** | Single non-pooled `mysqli` per PHP request (`config/database.php`); `ensureDatabaseSchema()` runs DDL checks per session; long-running exports/imports hold connections. | Shared `mysql2/promise` connection pool (`connectionLimit: 15+`, `enableKeepAlive: true`), versioned migrations (no runtime DDL in requests), BullMQ for heavy jobs. |
| **Excessive API requests** | `app_end.php` polls notifications & break countdowns on timers; pages re-fetch uncached data on every navigation. | TanStack Query with deduplication & staleTime, WebSockets for real-time notifications/chat/presence, Redis caching for dashboards & permissions. |
| **Frequent 403 / 401 errors** | 900s idle timeout with AJAX header nuance (`X-CRM-User-Active`), 15s duplicate-POST redirect loop, route regex mismatches in `manifest.php`, CSRF token expiration. | Stateless/HTTP-only JWT + refresh token rotation, explicit NestJS `@RequirePermission()` guards, structured 401 vs 403 error codes with request IDs, idempotency keys instead of POST hash redirects. |
| **Slow execution** | 17,914-line monolithic `functions.php` parsed on every request; synchronous bulk uploads, PDF generation, and uncached 2,277-line `slides_analytics.php`. | Modular NestJS domain services, Redis-cached analytics & metadata, BullMQ background workers for bulk CSV/XLSX, PDFs, payroll, and AI transcription. |

---

## 2. Schema & Data Integrity Gaps

1. **Missing Foreign Keys:** Only 6 explicit FKs exist across 116 core tables. In 2.0, enforce referential integrity in NestJS service transactions (`mysql2/promise` `beginTransaction`/`commit`/`rollback`) and add safe indexes where missing.
2. **Table Without Primary Key:** `temp_qacom` has no PK. Verify if still needed or archive/add PK during migration.
3. **Dynamic Campaign Tables (`leads_TG_*`):** 100 tables exist in production. 2.0 must preserve read/write compatibility via a controlled `CampaignLeadTableService` with strict identifier regex validation (`^leads_[A-Za-z0-9_]+$`), avoiding arbitrary DDL from user input.
4. **Hardcoded Rules to Externalize:**
   - Paid leave `2026-06-01` cutoff in `hrPaidLeaveEligibilityMeta()` -> configurable Leave Policy table/settings.
   - `DAILY_INCENTIVE_AMOUNT` (500) & `MONTHLY_BONUS_AMOUNT` (10000) in `constants.php` -> configurable Incentive Slabs.
   - `WEBHOOK_SECRET_KEY` hardcoded fallback in `api/v1/webhook_lead.php` -> environment variable / secrets manager.

---

## 3. New Capabilities Required in 2.0

1. **Biometric Device Integration Layer:** Decoupled device registration, employee-device mapping, punch ingestion with duplicate prevention, health monitoring, and failed sync logs.
2. **`file_required` Field Attribute:** Controlled enhancement to Dynamic Form Builder schema (`forms.schema_json`).
3. **Configurable Leave Policies:** Generalize joining-month eligibility, accrual, probation, carry-forward, and expiry while preserving historical leave records.
4. **Parallel Migration Safety:** 2.0 must run alongside PHP without altering PHP files or writing to the same business records simultaneously until module-level cutover.
