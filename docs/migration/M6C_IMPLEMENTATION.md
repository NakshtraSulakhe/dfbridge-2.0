# M6C Implementation — Duplicate Detection & Suppression

## Scope
Milestone 6C implements **Duplicate Detection, Flagged Duplicate Review & Resolution, Live Duplicate Lookup, and 90-Day Client Domain Suppression Management** while preserving all M6A/M6B functionality.

## Implemented Components
- **Backend (`apps/api/src/modules/leads/leads-duplicates.service.ts` & `leads.controller.ts`):**
  - `POST /api/v1/leads/duplicates/search`: Legacy `check_duplicates.php` / `findDuplicateLeads()` port with role-aware campaign/client/vendor/agent scoping and cross-agent PII masking.
  - `GET /api/v1/leads/duplicates/queue`: Lists `Duplicate/Supp` flagged leads (matching the `leads.qa_status` MySQL ENUM) with summary KPI counts, search, date filters, sorting, and pagination.
  - `PATCH /api/v1/leads/duplicates/:id/resolve`: Authorized QA/operations/admin resolution & override with mandatory reason, transactional sync across `leads`, `leads_<campaign_code>`, `qa_audit_logs`, and `lead_activity` (`duplicate_resolution`).
  - `GET /api/v1/leads/suppression`: Lists active 90-day client `Delivered` domain suppressions (`leads` + `campaign_details`) and campaigns with uploaded `suppression_path` files.
  - `POST /api/v1/leads/suppression/check-domain`: Checks whether a domain/email/website is suppressed for a campaign's client within a configurable day window (`90` default).
- **Frontend (`/leads/duplicates` & `/leads/suppression`):**
  - [duplicates/page.tsx](file:///c:/Users/nakshtra_sulakhe/Desktop/CRM_2.0/demandflow-bridge-2/apps/web/src/app/leads/duplicates/page.tsx): Summary KPI cards, Flagged Queue table, Live Duplicate Lookup tab, and Resolve Duplicate modal.
  - [suppression/page.tsx](file:///c:/Users/nakshtra_sulakhe/Desktop/CRM_2.0/demandflow-bridge-2/apps/web/src/app/leads/suppression/page.tsx): Domain Suppression Checker, Active 90-Day Delivered Domain Suppressions table, and Campaigns with Suppression Files card.
