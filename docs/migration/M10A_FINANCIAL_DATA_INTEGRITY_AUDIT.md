# M10A Financial Data Integrity Audit

**Date:** 2026-12-22

- Preserves existing `revenue_invoices` (`4` rows), `revenue_invoice_items` (`10` rows), `sales_commissions` (`3` rows), and `fx_rates` (`36` rows).
- All invoice + line-item + commission-sync operations in M10B must execute inside `withTransaction`.
