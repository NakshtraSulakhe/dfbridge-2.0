# M10A Sales Commission Mapping

**Date:** 2026-12-22  
**Source:** `../Demandflowbridge-main/includes/functions.php:7157-7220` (`syncSalesCommissionForInvoice`)

- Resolves `sales_owner_id` (falling back to `getSalesOwnerForClient($clientId)`).
- Looks up `commission_percent` from `sales_commission_settings`.
- Computes `commission_amount = round(total * (pct / 100.0), 2)`.
- Maps invoice `status` → commission `status`: `'Paid' → 'paid'`, `'Cancelled' → 'cancelled'`, else `'pending'`.
- Idempotent upsert into `sales_commissions` via `ON DUPLICATE KEY UPDATE`.
