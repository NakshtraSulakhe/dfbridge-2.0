# Sales Business Rule Mapping — Phase 0

| Legacy Rule | PHP Function | Database Source | New Implementation | Test |
|---|---|---|---|---|
| **Manager resolution for SDR** | `getSalesManagerForSdr()`, `resolveSalesManagerAssignment()` | `sales_manager_sdr_map` (`ORDER BY id DESC LIMIT 1`, `role IN ('sales_manager','sales_director')`) | `SalesHierarchyService.resolveManagerAssignment()` | PASS (`milestone3a.test.ts` #2) |
| **Role-based prospect scoping** | `getSalesScopeUserIdsForCurrentUser()` | `users`, `sales_manager_sdr_map` (Director/Admin = all; Manager = self + mapped SDRs; SDR = self only) | `SalesHierarchyService.getScopeUserIds()` | PASS (`milestone3a.test.ts` #2 & #4) |
| **Duplicate prospect detection** | `findDuplicateSalesLeads()` | `sales_leads` (`company_name`, `website_domain`, `contact_email`, `linkedin_url`) | `ProspectsService.findDuplicates()` | PASS (`milestone3a.test.ts` #4) |
| **Outreach presets** | `lead-create.php` JS presets (`called`, `emailed`, `linkedin`, `voicemail`, `meeting`) | Client-side form preset helper | Preserved in Prospect Create (`OUTREACH_PRESETS`) & UI | PASS (Browser QA `/sales/prospects/new`) |
| **Client Code generation** | `generateClientCode()` | `clients` (`DFB-<3_ALPHA>-<4_DIGIT>`, fallback `DFB-CL-<4_HEX>`) | `ConversionService.generateClientCode()` | PASS (`milestone3a.test.ts` #1 & #4) |
| **Closed Won -> Client conversion** | `convertSalesLeadToClient()` | `sales_leads`, `clients`, `client_contacts`, `sales_client_ownership`, `sales_lead_activities` (requires `status = 'Closed Won'`, duplicate client check, idempotent if `client_id` set) | `ConversionService.convertToClient()` inside `withTransaction` | PASS (`milestone3a.test.ts` #3 & #4) |
| **Targets & Commission %** | `upsertSalesMonthlyTarget()`, `setSalesCommissionPercentForUser()`, `getSalesRevenueProgress()` | `sales_targets`, `sales_commission_settings`, `revenue_invoices`, `sales_commissions`, `fx_rates` | `SalesTargetsService` | PASS (Browser QA `/sales/targets` [200]) |
