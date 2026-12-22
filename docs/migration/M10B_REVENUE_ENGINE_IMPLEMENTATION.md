# M10B Revenue Engine Implementation

**Date:** 2026-12-23  
**Module:** `RevenueModule` (`apps/api/src/modules/revenue/`)  
**Database Driver:** `mysql2/promise` (parameterized SQL, no ORM)

## Architecture

1. **`RevenueCalculationService`** (`apps/api/src/modules/revenue/revenue-calculation.service.ts`)
   - Shared calculation engine used by all revenue endpoints (zero duplicated SQL or formula logic).
   - Implements `round2()`, `normalizeCurrency()`, `toUsd()`, `toInr()`, `getUsdInrRate()`, `computeCampaignCplMetrics()`, `resolveDashboardRange()`, and `businessLocalToUtcString()`.
   - Resolves dashboard date presets (`today`, `this_month`, `yesterday`, `last_week`, `overall`, `custom`) in `America/New_York` (`opsBusinessTz`) and converts boundaries to UTC for `COALESCE(l.created_at_utc, l.created_at)` filtering.

2. **`RevenueService`** (`apps/api/src/modules/revenue/revenue.service.ts`)
   - `getDashboard(user, query)`: Returns CPL allocated/generated/pending USD, accepted billable revenue (native, USD, INR), payroll net/incentives, manual expenses, overall ROI, currency breakdown, daily trends, client-wise revenue, paginated/sortable campaign breakdown, payroll summary, and agent ROI summary.
   - `getAgentRoi(user, query)`: Read-only port of `modules/revenue/agent-roi.php`.
   - `getVendorRevenue(user, query)`: Read-only port of `modules/vendors/vendor-revenue.php`.

3. **`RevenueController`** (`apps/api/src/modules/revenue/revenue.controller.ts`)
   - `GET /api/v1/revenue/dashboard`
   - `GET /api/v1/revenue/agent-roi`
   - `GET /api/v1/revenue/vendors`

## Deferred to M10C
- Invoice CRUD (`invoices.php`, `invoice-edit.php`, `invoice-view.php`, `invoice-pdf.php`)
- Invoice payment recording & `syncSalesCommissionForInvoice`
- Manual expense mutations (`expenses.php`)
- Bill-To template CRUD (`billto-templates.php`)
- Client/Vendor billing profile mutations (`client-billing.php`, `vendor-billing.php`)
- Manual `campaign_revenue` override POST (`revenue.php`)
