# Milestone 3A — Final Acceptance Matrix

| Domain / Requirement | Evidence | Status | Notes / Action |
|---|---|---|---|
| 18-Field Prospect Intake Form (`/sales/prospects/new`) | `SALES_FINAL_LEGACY_PARITY_AUDIT.md`, Browser QA | **VERIFIED** | All 18 fields, 3 tabs, 5 presets match legacy |
| 10-Column Prospect Table & Filters (`/sales/prospects`) | `SALES_FINAL_LEGACY_PARITY_AUDIT.md`, Browser QA | **VERIFIED** | Search, status, priority, due filters, `perPage=25`, `min-w-0` responsive fix |
| Duplicate Detection (`findDuplicates`) | `milestone3a.test.ts` #4 & #5 | **VERIFIED** | Aligned `company_name` LIKE, `website_domain`, `contact_email_domain` + exact email, `linkedin_url` |
| Sales Hierarchy & Record-Level RBAC | `milestone3a.test.ts` #2, #3, #5, #6 | **VERIFIED** | Director/Manager/SDR scoping & 403 enforcement tested |
| Closed Won -> Client Conversion | `SALES_FINAL_CONVERSION_TEST_RESULTS.md` | **VERIFIED** | `withTransaction`, `FOR UPDATE`, rollback, idempotency verified |
| Sales Dashboard (`/sales`) | `SalesTargetsService.getDashboardSummary()`, Browser QA | **VERIFIED** | Scoped KPIs, overdue/due today counts, recent prospects |
| Sales Targets & Commission % (`/sales/targets`) | `SalesTargetsService.getTargetsForMonth()`, Browser QA | **PARTIAL** | Core targets, commission %, FX, paid invoices/commissions **VERIFIED**; legacy `getSalesRevenueProgress()` (campaign CPL from `campaigns` + `leads_<code`) deferred to Campaign/Revenue milestones (M3B/M3C) |
| Existing Data Integrity (`leads` DB) | `SALES_FINAL_DATA_INTEGRITY_REPORT.md` | **VERIFIED** | 0 net row delta across all 8 audited tables |
| Workspace Tests & Builds | `pnpm -r test`, `nest build`, `tsc --noEmit`, `next build` | **VERIFIED** | `30/30` API tests + all workspace suites pass; 0 build/type errors |
| Browser QA (7 `/sales/*` routes, Light & Dark) | `Mobile Overflow & 6-Viewport Verifier` (`320px`, `375px`, `430px`, `1440px`) | **VERIFIED** | 6/6 viewport/theme checks PASS (`scrollWidth === innerWidth`), 0 console/HTTP errors |
