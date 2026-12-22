# Campaign CPL Implementation (`getSalesRevenueProgress()`) — Milestone 5E

- **Backend:** `SalesTargetsService.getSalesRevenueProgress()` (`apps/api/src/modules/sales/targets/sales-targets.service.ts`) exposed via `GET /api/v1/sales/revenue-progress`.
- **Exact Legacy Formula Preserved:**
  1. Resolves scoped `client_id`s from `sales_client_ownership` using `SalesHierarchyService.getScopeUserIds(actor)`.
  2. Queries `campaigns` JOIN `campaign_details` for those `client_id`s where `cpl > 0`.
  3. Converts `cpl` from `INR` to `USD` using latest `fx_rates.usd_inr` when `cpl_currency = 'INR'` (otherwise `USD`).
  4. `allocatedUsd += cplUsd * totalLeads` (where `totalLeads > 0`).
  5. Queries `leads` grouped by `campaign_id` for `approved` (`qa_status = 'Qualified'`) + `rejected` (`qa_status = 'Disqualified'`) -> `delivered = approved + rejected`.
  6. `generatedUsd += cplUsd * delivered`.
  7. `pendingUsd = Math.max(0, allocatedUsd - generatedUsd)`.
- **Tests:** Verified in `milestone5de.test.ts` #2 (global admin/director calculation + unowned SDR zero-scope check).
