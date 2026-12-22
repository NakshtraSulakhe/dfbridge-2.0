# M10B Agent ROI Mapping

**Date:** 2026-12-23  
**Legacy Source:** `modules/revenue/agent-roi.php`  
**New API:** `GET /api/v1/revenue/agent-roi` (Read-Only)  
**New Route:** `/revenue/agent-roi` (`apps/web/src/app/revenue/agent-roi/page.tsx`)

## Form / Filter Mapping

| Legacy Field | Legacy Label | Input Type | Required | New Component | Parity |
|---|---|---|---|---|---|
| `month` | Month | Month (`YYYY-MM`) | No | `Input type="month"` | **VERIFIED** |
| `agent_id` | Agent | Select / ID | No | `Input` | **VERIFIED** |

## Table Mapping

| Legacy Column | Legacy Label | Data Source | New Column | Visibility | Parity |
|---|---|---|---|---|---|
| `agent_name` | Agent | `leads.agent_name` / `users.full_name` | `Agent` | Global + Sales Director | **VERIFIED** |
| `billable` | Accepted | `COUNT(client_delivery_status = 'Accepted')` | `Accepted` | Global + Sales Director | **VERIFIED** |
| `revenue_inr` | Revenue (INR) | `inr + usd * usd_inr` | `Revenue (INR)` | Global + Sales Director | **VERIFIED** |
| `net_inr` | Net (INR) | `hr_payslips.salary_data.net_salary` | `Net (INR)` | Global + Sales Director | **VERIFIED** |
| `incentives_inr` | Incentives (INR) | `hr_payslips.salary_data.earnings.incentives` | `Incentives (INR)` | Global + Sales Director | **VERIFIED** |
| `cost_inr` | Cost (INR) | `net_inr` | `Cost (INR)` | Global + Sales Director | **VERIFIED** |
| `roi` | ROI | `revenue_inr / cost_inr` | `ROI` | Global + Sales Director | **VERIFIED** |

## Deferred Dependencies
- Direct link to HR Payslip PDF view (`../hr/payslip-view.php`) uses M2C `/hr/payslips` route.
