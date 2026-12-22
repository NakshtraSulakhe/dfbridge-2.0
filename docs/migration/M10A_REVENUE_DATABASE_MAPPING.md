# M10A Revenue Database Mapping

**Date:** 2026-12-22

| Table | Live Rows | Purpose |
|---|---|---|
| `revenue_invoices` | `4` | Client invoices (`invoice_no`, `status`, `issue_date`, `due_date`, `currency`, `client_id`, `campaign_id`, `subtotal`, `tax_rate`, `tax_amount`, `total`, `paid_at`, `sales_owner_id`, `sales_manager_id`) |
| `revenue_invoice_items` | `10` | Line items (`invoice_id`, `description`, `qty`, `unit_price`, `amount`, `sort_order`) |
| `revenue_invoice_billto_profiles` | `1` | Saved Bill-To templates |
| `revenue_invoice_settings` | `1` | Bill-From & bank details |
| `sales_commissions` | `3` | Sales commissions (`invoice_id`, `sales_user_id`, `commission_percent`, `billable_total`, `commission_amount`, `status`, `invoice_status`) |
| `sales_commission_settings` | `3` | Per-user commission percentages |
| `fx_rates` | `36` | `usd_inr` exchange rates |
| `campaign_revenue` | `0` | Campaign revenue snapshots |
| `client_billing_profiles` | `0` | Client billing profiles |
| `revenue_manual_expenses` | `0` | Manual expenses |
| `vendor_billing_profiles` | `0` | Vendor billing profiles |
