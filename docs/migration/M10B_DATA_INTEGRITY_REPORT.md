# M10B Data Integrity Report

**Date:** 2026-12-23  
**Database:** `leads` (`mysql2/promise`, read-only queries in M10B)  
**Schema Changes:** None (`0` migrations applied)

## Before & After Table Row Counts

| Table | Before Count | After Count | Delta |
|---|---|---|---|
| `campaigns` | `101` | `101` | `0` |
| `campaign_details` | `100` | `100` | `0` |
| `campaign_revenue` | `0` | `0` | `0` |
| `clients` | `24` | `24` | `0` |
| `sales_client_ownership` | `27` | `27` | `0` |
| `leads` | `23812` | `23812` | `0` |
| `fx_rates` | `36` | `36` | `0` |
| `hr_payslips` | `313` | `313` | `0` |
| `revenue_manual_expenses` | `0` | `0` | `0` |
| `revenue_invoices` | `4` | `4` | `0` |
| `revenue_invoice_items` | `10` | `10` | `0` |
| `sales_commissions` | `3` | `3` | `0` |
| `vendor_campaign_map` | `2` | `2` | `0` |
| `vendors` | `1` | `1` | `0` |
| `client_billing_profiles` | `0` | `0` | `0` |
| `vendor_billing_profiles` | `0` | `0` | `0` |

**Conclusion:** All financial, lead, campaign, client, FX, and payroll tables have `0` delta. No invoices, invoice items, commission records, payment statuses, or FX history were modified.
