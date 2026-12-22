# Milestone 3A — Sales Hierarchy & Sales CRM Implementation

## Overview

Milestone 3A migrates the legacy PHP Sales Organization and Sales CRM (`modules/sales/*` and Sales helpers in `includes/functions.php`) into DemandFlow Bridge 2.0 using NestJS (`apps/api/src/modules/sales/`), `mysql2/promise` parameterized SQL (no ORM), and Next.js App Router (`apps/web/src/app/sales/`) with the Neumorphism Light (default) / Dark design system.

## Backend (`apps/api/src/modules/sales/`)

- `sales.module.ts` — Registers `SalesHierarchyController`, `ProspectsController`, `SalesTargetsController`, `SalesHierarchyService`, `ProspectsService`, `ConversionService`, `SalesTargetsService` (imported in `apps/api/src/app.module.ts`).
- `sales.constants.ts` — Preserves `SALES_STATUSES` (8), `SALES_PRIORITIES` (4), `SALES_SOURCES` (6), `SALES_DUE_FILTERS` (4), `OUTREACH_PRESETS` (5), `extractDomain()`, `buildClientCodeCandidate()`, and `buildFallbackClientCode()`.
- `hierarchy/sales-hierarchy.service.ts` & `sales-hierarchy.controller.ts` — Implements `getSalesManagerForSdr`, `getCurrentSalesSdrIdsForManager`, `getScopeUserIds`, `resolveManagerAssignment`, `getHierarchyOverview`, and `updateManagerSdrMap`.
- `prospects/prospects.service.ts` & `prospects.controller.ts` — Implements `findDuplicates`, `listProspects` (`perPage=25`), `getProspectById`, `createProspect`, `updateProspect`, `addActivity`, `deleteProspect`, and `listAccounts`.
- `conversion/conversion.service.ts` — Implements `generateClientCode` (`DFB-<3CHAR>-<4DIGIT>`) and transactional `convertToClient` inside `withTransaction`.
- `targets/sales-targets.service.ts` & `sales-targets.controller.ts` — Implements `GET /sales/dashboard`, `GET /sales/targets`, and `POST /sales/targets`.

## Frontend (`apps/web/src/app/sales/`)

- `/sales` (`page.tsx`) — Sales Overview KPIs, Pipeline by Stage, Recent Activity, Quick Actions.
- `/sales/prospects` (`prospects/page.tsx`) — 10-column pipeline table, 4-control filter bar, pagination, Check Duplicate modal.
- `/sales/prospects/new` (`prospects/new/page.tsx`) — Exact 18-field 3-tab intake (`Company`, `Contact`, `Pipeline`) + 5 outreach presets.
- `/sales/prospects/[id]` (`prospects/[id]/page.tsx`) — Scoped detail view, status-synced activity logger, timeline, and Closed-Won client conversion action.
- `/sales/manager-map` (`manager-map/page.tsx`) — Sales Directors, Sales Teams, and Manager <-> SDR mapping matrix.
- `/sales/targets` (`targets/page.tsx`) — Monthly new-account & revenue targets, commission %, FX rate banner, and progress tracking.
- `/sales/accounts` (`accounts/page.tsx`) — Converted Closed-Won client accounts with client codes, ownership, and source prospect links.

## Database Compatibility

No schema migrations were required. All queries target the existing `leads` tables (`sales_manager_sdr_map`, `sales_leads`, `sales_lead_activities`, `sales_targets`, `sales_commission_settings`, `sales_client_ownership`, `clients`, `client_contacts`, `fx_rates`, `revenue_invoices`, `users`, `teams`, `team_members`).
