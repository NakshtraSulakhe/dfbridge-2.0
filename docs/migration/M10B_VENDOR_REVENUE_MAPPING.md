# M10B Vendor Revenue Mapping

**Date:** 2026-12-23  
**Legacy Source:** `modules/vendors/vendor-revenue.php` (read-only); `modules/vendors/vendor-billing.php` & `modules/clients/client-billing.php` (billing profile mutations deferred to M10C)  
**New API:** `GET /api/v1/revenue/vendors` (Read-Only)  
**New Route:** `/revenue/vendors` (`apps/web/src/app/revenue/vendors/page.tsx`)

## Form / Filter Mapping

| Legacy Field | Legacy Label | Input Type | Required | New Component | Parity |
|---|---|---|---|---|---|
| `vendor_id` | Vendor | Select (global roles only) | No | `Select` | **VERIFIED** |
| `date_from` | From | Date | No | `Input type="date"` | **VERIFIED** |
| `date_to` | To | Date | No | `Input type="date"` | **VERIFIED** |

## Table & KPI Mapping

| Legacy Column / Card | Legacy Label | Data Source | New Column / Card | Visibility | Parity |
|---|---|---|---|---|---|
| `total_billable` | Total Billable | `COUNT(client_delivery_status = 'Accepted')` | `Total Billable Leads` StatCard | Global / Scoped Vendor | **VERIFIED** |
| `total_revenue` | Total Revenue (USD) | `SUM(accepted * vendor_cpl)` converted to USD | `Total Revenue (USD)` StatCard | Global / Scoped Vendor | **VERIFIED** |
| `name` / `code` | Campaign / Code | `campaigns` + `campaign_details` + `vendor_campaign_map` | `Campaign` / `Code` | Global / Scoped Vendor | **VERIFIED** |
| `approved` | Leads | `COUNT(client_delivery_status = 'Accepted')` | `Accepted` | Global / Scoped Vendor | **VERIFIED** |
| `vendor_cpl` | CPL | `vendor_campaign_map.vendor_cpl` | `Vendor CPL` | Global / Scoped Vendor | **VERIFIED** |
| `revenue` | Revenue | `approved * vendor_cpl` | `Revenue` | Global / Scoped Vendor | **VERIFIED** |

## Deferred Workflows
- `modules/clients/client-billing.php` (`save_client_billing` POST) and `modules/vendors/vendor-billing.php` (`save_vendor_billing` POST) are billing profile mutations deferred to M10C.
