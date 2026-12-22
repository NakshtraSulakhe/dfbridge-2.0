# M10B Revenue Permission Audit

**Date:** 2026-12-23  
**Legacy Sources:** `modules/revenue/revenue-dashboard.php`, `modules/revenue/agent-roi.php`, `modules/vendors/vendor-revenue.php`, `includes/functions.php:7252` (`getSalesScopeUserIdsForCurrentUser`), `config/access/manifest.php`

## Role & Ownership Matrix

| Role | `/revenue/dashboard` | `/revenue/agent-roi` | `/revenue/vendors` | Scoping & Confidentiality |
|---|---|---|---|---|
| `admin`, `director`, `manager_director`, `operations_director`, `finance` | **Global** | **Global** | **Global** | Full visibility including payroll summary & ROI |
| `sales_director` | **Sales All** | **Allowed** | **Denied (`403`)** | All `sales_client_ownership` clients; payroll PII omitted on dashboard |
| `sales_manager` | **Sales Scoped** | **Denied (`403`)** | **Denied (`403`)** | Owned clients (`owner_id`/`manager_id IN [self, ...SDRs]`); payroll PII omitted; cross-client IDOR returns `403` |
| `sdr` | **Sales Scoped** | **Denied (`403`)** | **Denied (`403`)** | Owned clients (`owner_id`/`manager_id = self`); payroll PII omitted; cross-client IDOR returns `403` |
| `vendor_admin`, `vendor_user` | **Denied (`403`)** | **Denied (`403`)** | **Vendor Scoped** | Locked to `user.vendorId`; cross-vendor IDOR returns `403` |
| `operations_manager`, `operations_agent`, `qa_*`, `email_marketing_*`, `client_*` | **Denied (`403`)** | **Denied (`403`)** | **Denied (`403`)** | Blocked at `RevenueService` & `PermissionsGuard` |
