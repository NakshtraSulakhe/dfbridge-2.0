# M10A Role Permission Mapping

**Date:** 2026-12-22

- `admin`, `director`, `manager_director`, `operations_director`, `finance`: Full revenue dashboard, invoice CRUD, payment status, and commission visibility.
- `sales_director`, `sales_manager`, `sdr`: Scoped to owned clients/commissions (`sales_owner_id` / `sales_manager_id`).
- `agent`, `qa`, `vendor_*`, `client_*`: Denied.
