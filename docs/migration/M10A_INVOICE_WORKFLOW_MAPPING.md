# M10A Invoice Workflow Mapping

**Date:** 2026-12-22

- **Creation (`invoices.php` / `invoice-edit.php`):** Generates unique `invoice_no`, associates `client_id` / `client_code` / `campaign_id`, computes `subtotal = sum(qty * unit_price)`, `tax_amount = subtotal * (tax_rate / 100)`, `total = subtotal + tax_amount`.
- **Statuses:** `Draft`, `Sent`, `Paid` (sets `paid_at`), `Cancelled`.
- **Commission Sync:** Every invoice create/update/status change calls `syncSalesCommissionForInvoice($invoiceId, $actorUserId)`.
