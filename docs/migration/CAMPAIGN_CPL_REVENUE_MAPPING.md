# Campaign CPL Revenue Mapping (`getSalesRevenueProgress()`) — M5 Phase 0

**Legacy Source:** `../Demandflowbridge-main/includes/functions.php:7348-7419`  
**Deferred From:** Milestone 3A (`SalesTargetsService`) — **must be completed only when Campaign Management (M5) & Lead/Revenue (M6/M9) inputs exist.**

## Exact Legacy Calculation
1. **Scope Resolution:** Calls `getSalesScopeUserIdsForCurrentUser($user)`:
   - `admin` / `sales_director`: all `client_id`s in `sales_client_ownership`.
   - `sales_manager` / `sdr`: `DISTINCT client_id` from `sales_client_ownership WHERE owner_id IN ($scope) OR manager_id IN ($scope)`.
2. **Campaign Loop (`clients` -> `campaigns`):** For each scoped `client_id`:
   - Queries `SELECT c.id AS campaign_id, d.total_leads, d.cpl FROM campaigns c JOIN campaign_details d ON d.campaign_id = c.id WHERE d.client_id = ?`.
   - Skips campaigns where `campaign_id <= 0` or `cpl <= 0`.
   - Increments `campaigns` count.
   - `allocated_usd += (cpl * total_leads)` (if `total_leads > 0`).
3. **Delivered Leads Lookup (`getCampaignLeadTableStats($campaignId)`):**
   - `delivered = (int)($stats['approved'] ?? 0) + (int)($stats['rejected'] ?? 0)` (note: `approved` = `qa_status = 'Qualified'`, `rejected` = `qa_status = 'Disqualified'` from `leads`).
   - `generated_usd += (cpl * delivered)` (if `delivered > 0`).
4. **Pending:** `pending_usd = max(0.0, allocated_usd - generated_usd)`.
5. **Return Shape:** `{ allocated_usd, generated_usd, pending_usd, clients, campaigns }`.

## Required M5/M6 Inputs
- `campaign_details` (`client_id`, `total_leads`, `cpl`) + `getCampaignLeadTableStats()` (`leads` table `qa_status` counts) — both read-only in M5/M6 without altering existing formulas.
