# M10B Revenue Dashboard Mapping

**Date:** 2026-12-23  
**Legacy Source:** `modules/revenue/revenue-dashboard.php`, `modules/revenue/revenue.php`  
**New Route:** `/revenue` (`apps/web/src/app/revenue/page.tsx`)

## Form / Filter Mapping

| Legacy Field | Legacy Label | Input Type | Required | New Component | Parity |
|---|---|---|---|---|---|
| `range_preset` | Range | Select (`today`, `this_month`, `yesterday`, `last_week`, `overall`, `custom`) | No | `Select` | **VERIFIED** |
| `start_date` | Start | Date | Conditional (`custom`) | `Input type="date"` | **VERIFIED** |
| `end_date` | End | Date | Conditional (`custom`) | `Input type="date"` | **VERIFIED** |
| `month` | Payroll | Month (`YYYY-MM`) | No | `Input type="month"` | **VERIFIED** |
| — | Currency | Select (`ALL`, `USD`, `INR`) | No | `Select` | **VERIFIED** |
| `q` | Search | Text | No | `Input` | **VERIFIED** |

## Table & Card Mapping

| Legacy Column / Card | Legacy Label | Data Source | New Column / Card | Visibility | Parity |
|---|---|---|---|---|---|
| CPL Allocated | Allocated (USD) | `campaign_details.cpl * total_leads` | `CPL Allocated (USD)` StatCard | All authorized | **VERIFIED** |
| CPL Generated | Generated (USD) | `cpl * (Qualified + Disqualified)` | `CPL Generated (USD)` StatCard | All authorized | **VERIFIED** |
| CPL Pending | Pending (USD) | `max(0, allocated - generated)` | `CPL Pending (USD)` StatCard | All authorized | **VERIFIED** |
| Accepted Revenue | Generated Revenue | `cpl * (client_delivery_status = 'Accepted')` | `Accepted Revenue` StatCard | All authorized | **VERIFIED** |
| Total Salary (Net) | Total Salary (Net) | `hr_payslips.salary_data` | `Total Salary (Net)` StatCard | Global only | **VERIFIED** |
| Total Incentives | Total Incentives | `hr_payslips.salary_data.earnings.incentives` | `Total Incentives` StatCard | Global only | **VERIFIED** |
| Manual Expenses | Manual Expenses | `revenue_manual_expenses` | `Manual Expenses` StatCard | Global only | **VERIFIED** |
| Overall ROI | ROI (Revenue ÷ Payroll) | `accepted_revenue_inr / total_salary_net_inr` | `Overall ROI` StatCard | Global only | **VERIFIED** |
| Currency Breakdown | Revenue by Currency | Aggregated by `cpl_currency` | Currency Breakdown Card | All authorized | **VERIFIED** |
| Daily Trend | Revenue Trends | `leads` grouped by `DATE(created_at_utc)` | Daily Revenue Trend Card | All authorized | **VERIFIED** |
| Client-wise Revenue | Client-wise Revenue | `clients` + `campaign_details` + `leads` | Client-wise Revenue Table | Scoped | **VERIFIED** |
| Campaign Revenue | Campaign-wise Revenue | `campaigns` + `campaign_details` + `leads` | Paginated & Sortable Campaign Table | Scoped | **VERIFIED** |
| Payroll Summary | Payroll Summary | `hr_payslips` + `users` | Payroll Summary Table | Global only | **VERIFIED** |
| Agent ROI Summary | Agent ROI (Month) | `leads` + `hr_payslips` | Agent ROI Summary Table | Global only | **VERIFIED** |
