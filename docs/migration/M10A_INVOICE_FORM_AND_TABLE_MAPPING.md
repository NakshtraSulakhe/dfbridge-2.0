# M10A Invoice Form and Table Mapping

**Date:** 2026-12-22

- **Invoice Form:** `invoice_no`, `status`, `issue_date`, `due_date`, `currency`, `client_id`, `campaign_id`, `bill_to_name`, `bill_to_address`, `tax_rate`, `notes`, `items[]` (`description`, `qty`, `unit_price`, `amount`).
- **Invoice Table:** `invoice_no`, `client_name`, `issue_date`, `due_date`, `currency`, `total`, `status`, `paid_at`, actions (`View`, `Edit`, `PDF`, `Mark Paid`).
