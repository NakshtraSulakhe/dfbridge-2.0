# Milestone 5 — Acceptance Matrix

| Phase / Area | Backend API | Legacy Parity | Automated Tests | Browser QA (Light/Dark, 1440/375) | Status |
|---|---|---|---|---|---|
| **M5A: Campaign Management** (`/campaigns/list`, `/create`, `/[id]`) | `GET/POST/PATCH /campaigns`, `code-preview`, `status`, `notes` | Exact (`TG-*` code, 5 statuses, 7 criteria, financial masking) | `milestone5a.test.ts` (`2/2`) | **PASS** | **VERIFIED** |
| **M5B: Dynamic Form Builder** (`/forms`) | `GET/POST/PATCH /forms`, `POST /forms/:id/copy` | Exact (SHA-256 fingerprint, `accepted_duplicates >= 1`, Live lock, `copy_nonce`) | `milestone5bc.test.ts` (`2/2`) | **PASS** | **VERIFIED** |
| **M5C: Form Assignment & Dynamic Lead Tables** | `POST /forms/:id/assign`, `DynamicTableService` | Exact (`GET_LOCK` serialized, additive `TEXT NULL`, 100 existing tables untouched) | `milestone5bc.test.ts` (`2/2`) | **PASS** | **VERIFIED** |
| **M5D: Campaign Allocation** (`/campaigns/allocation`) | `GET/PUT /campaigns/:id/allocation`, `daily-targets` | Exact (`team_campaigns`, `operations_campaign_assignments`, `campaign_daily_targets`) | `milestone5de.test.ts` (`1/1`) | **PASS** | **VERIFIED** |
| **M5E: Dashboard & Deferred CPL Progress** (`/campaigns`) | `GET /campaigns/dashboard`, `GET /sales/revenue-progress` | Exact (`allocatedUsd`, `generatedUsd`, `pendingUsd`, `fx_rates`) | `milestone5de.test.ts` (`1/1`) | **PASS** | **VERIFIED** |
| **MySQL Data Integrity** (`leads`) | — | 0 net delta across all 12 core tables & 100 dynamic `leads_*` tables | `CAMPAIGN_DATA_INTEGRITY_REPORT.md` | — | **VERIFIED** |
