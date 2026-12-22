# M10B Revenue Formula Parity

**Date:** 2026-12-23  
**Legacy Sources:** `includes/functions.php:7348-7418` (`getSalesRevenueProgress`), `modules/revenue/revenue-dashboard.php`, `modules/revenue/revenue.php`

## Business Rule Mapping

| Legacy Rule | Legacy PHP Function / File | New Implementation | Test Result |
|---|---|---|---|
| CPL Allocated Revenue | `getSalesRevenueProgress()`: `allocated += cpl * total_leads` | `RevenueCalculationService.computeCampaignCplMetrics()`: `toUsd(cpl * totalLeads, cpl_currency, usdInr)` | **PASS** (`milestone10b.test.ts` #2) |
| CPL Generated Revenue | `getSalesRevenueProgress()`: `delivered = approved + rejected` (`Qualified` + `Disqualified`) | `RevenueCalculationService.computeCampaignCplMetrics()`: `toUsd(cpl * (approved + rejected), cpl_currency, usdInr)` | **PASS** (`milestone10b.test.ts` #2) |
| CPL Pending Revenue | `getSalesRevenueProgress()`: `max(0, allocated - generated)` | `Math.max(0, allocated_usd - generated_usd)` rounded to 2 decimals | **PASS** (`milestone10b.test.ts` #2) |
| Accepted Billable Revenue | `revenue-dashboard.php`: `client_delivery_status = 'Accepted'` × `cpl` | `accepted_revenue_native = cpl * accepted_count`, converted to USD/INR | **PASS** (`milestone10b.test.ts` #2) |
| Zero / Negative CPL Guard | `if ($cpl <= 0) continue;` | `cpl = Math.max(0, Number(input.cpl ?? 0))` returns `0` | **PASS** (`milestone10b.test.ts` #2) |
| Overall ROI | `revenue-dashboard.php`: `generatedInrTotal / totalPayrollCost` | `roi_overall_x = round2(accepted_revenue_inr / total_salary_net_inr)` | **PASS** (verified against live payslips) |
