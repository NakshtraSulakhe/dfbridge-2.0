# Milestone 5 — Campaign Management & Dynamic Forms Implementation

## Backend (`apps/api/src/modules/`)
- `campaigns/campaigns.constants.ts` — Preserves `CAMPAIGN_STATUSES` (`Draft`, `Active`, `Live`, `Pause`, `Complete`), `CAMPAIGN_TYPES`, `PACING_TYPES`, `DELIVERY_FORMATS`, `CPL_CURRENCIES`, and role lists (`CAMPAIGN_MANAGER_ROLES`, `FINANCIAL_VIEW_ROLES`, `FINANCIAL_EDIT_ROLES`).
- `campaigns/campaigns.service.ts` & `campaigns.controller.ts` — Implements `generateCampaignCode()` (with MySQL `GET_LOCK` advisory serialization), `listCampaigns()` (tab counts, date/search filters, financial CPL & `clientName` masking), `getCampaignById()`, `createCampaign()`, `updateCampaign()`, `setCampaignStatus()` (Live requires `campaign_forms`), `addCampaignNote()`, `getAllocation()`, `saveAllocation()`, `saveDailyTargets()`, and `getDashboardSummary()`.
- `forms/dynamic-table.service.ts` — Implements `DynamicTableService.ensureCampaignLeadTable()` with strict identifier validation, MySQL `GET_LOCK` advisory lock, `CREATE TABLE IF NOT EXISTS` (34 base cols + 5 indexes), additive `ADD COLUMN ... TEXT NULL`, and `ER_DUP_FIELDNAME` (`1060`) race handling.
- `forms/forms.service.ts` & `forms.controller.ts` — Implements SHA-256 fingerprint deduplication (`createOrReuseForm`), `validateAndNormalizeSchema`, Live-campaign structural lock (`updateForm`), `createEditableCopy` (`copy_nonce` validation), and `assignFormToCampaign()`.
- `sales/targets/sales-targets.service.ts` & `sales-targets.controller.ts` — Implements `getSalesRevenueProgress()` (`GET /api/v1/sales/revenue-progress`) with exact legacy `allocated_usd`, `generated_usd`, and `pending_usd` calculation and `fx_rates` INR->USD conversion.

## Frontend (`apps/web/src/app/`)
- `/campaigns` (`campaigns/page.tsx`) — Campaign Dashboard.
- `/campaigns/list` (`campaigns/list/page.tsx`) — Campaign Directory with status tabs, filters, CPL visibility, pagination.
- `/campaigns/create` (`campaigns/create/page.tsx`) — Campaign Create with live `TG-*` code preview, 7 targeting criteria, custom specs repeater.
- `/campaigns/[id]` (`campaigns/[id]/page.tsx`) — Campaign Detail, lead stats, status switcher, notes.
- `/campaigns/allocation` (`campaigns/allocation/page.tsx`) — Team (`team_campaigns`) & Operations User (`operations_campaign_assignments`) allocation.
- `/forms` (`forms/page.tsx`) — Dynamic Form Builder, Live lock banner, `Create Editable Copy`, and `Assign to Campaign`.
