# Sales Migration Gap Analysis — Phase 0

## 1. Identified Gaps & Design Decisions

1. **No Existing Sales API/UI in 2.0:** `apps/api/src/modules/sales/` does not exist yet, and `/sales/*` routes currently fall through to `/[...slug]`.
2. **Legacy Schema Compatibility:** All `10` tables (`sales_manager_sdr_map`, `sales_leads` 216 rows, `sales_lead_activities`, `sales_targets` 10 rows, `sales_commission_settings` 3 rows, `sales_client_ownership` 27 rows, `sales_commissions` 3 rows, `fx_rates` 36 rows, `clients` 24 rows, `client_contacts` 22 rows) already exist in `leads` and **require zero destructive schema changes** (no new tables required for Milestone 3A!).
3. **Closed Won -> Client Conversion Restriction:** In `lead-view.php` line 66, only `sales_director`, `sales_manager`, or `admin` can execute `convert_to_client` (SDRs can mark `Closed Won` but cannot convert). We will preserve this exact restriction.
4. **SDR Manager Lock:** In `lead-create.php` lines 25–30, `sdr` users have `sales_manager_id` locked to `getSalesManagerForSdr(userId)`, and `sales_manager` users have it locked to themselves. We will enforce this on **both** backend (`resolveSalesManagerAssignment`) and frontend.
5. **Follow-up Timezone & Due Filters:** Legacy `leads.php` computes `Overdue`, `Due Today`, `Due 7 Days`, and `No Follow-up` excluding `Closed Won` and `Closed Lost`. We will preserve this exact filter logic.
6. **Navigation Alignment (`packages/permissions/src/navigation.ts`):** `navigation.ts` already defines `/sales`, `/sales/prospects`, `/sales/targets`, `/sales/accounts`, and `/sales/manager-map`. We will implement those exact routes (plus `/sales/prospects/new`, `/sales/prospects/[id]`, and `/sales/follow-ups` linked cleanly from Sales CRM).
