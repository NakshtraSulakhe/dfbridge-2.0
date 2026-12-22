# Sales Table Mapping — Phase 0

## 1. Prospect Pipeline Table (`leads.php`)

| Legacy Column | Label | Data Source | Formatting | Visibility | New Column | Parity |
|---|---|---|---|---|---|---|
| `company_name` | Company | `sales_leads.company_name`, `website` | Link to `/sales/prospects/[id]` + domain | Scoped by role | Company | Exact |
| `status` | Status | `sales_leads.status` | `StatusBadge` | All Sales roles | Status | Exact |
| `priority` | Priority | `sales_leads.priority` | `Badge` (`Urgent`/`High`/`Normal`/`Low`) | All Sales roles | Priority | Exact |
| `owner_name` | Owner | `users.full_name` (`owner_id`) | Text + role | All Sales roles | Owner | Exact |
| `manager_name` | Manager / Director | `users.full_name` (`sales_manager_id`) | Text | All Sales roles | Manager / Director | Exact |
| `next_follow_up_at` | Next Follow-up | `sales_leads.next_follow_up_at` | Date/time + Overdue badge | All Sales roles | Next Follow-up | Exact |
| `last_activity_at` | Last Touch | `sales_leads.last_activity_at` | Relative/formatted timestamp | All Sales roles | Last Touch | Exact |
| `last_comment` | Last Note | Latest `sales_lead_activities.comment` | Truncated preview | All Sales roles | Last Note | Exact |
| `updated_at` | Updated | `sales_leads.updated_at` + `updated_by_name` | Timestamp + actor | All Sales roles | Updated | Exact |
| — | Actions | View, Edit, Delete (permissioned) | Action buttons | Scoped (`canManageLead`) | Actions | Exact |

**Filters Preserved:** `q` (company, website, contact, email, LinkedIn), `status` (`All` + 8 statuses), `priority` (`All` + 4 priorities), `due` (`All`, `Overdue`, `Due Today`, `Due 7 Days`, `No Follow-up`), pagination (`25` per page).

## 2. Sales Targets Table (`targets.php`)

| Legacy Column | Label | Data Source | Formatting | Visibility | New Column | Parity |
|---|---|---|---|---|---|---|
| `full_name` | Sales User | `users` (`sales_director`, `sales_manager`, `sdr`) | Name + role badge | `admin`, `sales_director` (read-only scoped for manager/SDR) | Sales User | Exact |
| `target_new_accounts` | New Accounts Target | `sales_targets.target_new_accounts` | Integer input / actuals | Scoped | New Accounts | Exact |
| `target_revenue_usd` | Revenue Target (USD) | `sales_targets.target_revenue_usd` | USD currency | Scoped | Revenue Target | Exact |
| `commission_percent` | Commission % | `sales_commission_settings.commission_percent` | `%` (`0–100`) | Scoped | Commission % | Exact |
| `paid_revenue` | Actual Revenue | `revenue_invoices` (`status = 'Paid'`) + `fx_rates` | USD / INR | Scoped | Actual Revenue | Exact |
| `commission_paid` | Paid Commission | `sales_commissions` (`status = 'paid'`) | Monthly & YTD | Scoped | Commission Paid | Exact |
