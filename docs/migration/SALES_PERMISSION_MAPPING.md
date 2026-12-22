# Sales Permission Mapping — Phase 0

**Legacy Manifest:** `config/access/manifest.php` -> `packages/permissions/src/`

| Capability | Legacy PHP Check | 2.0 Permission Key(s) | Allowed Canonical Roles |
|---|---|---|---|
| **Sales Dashboard & Pipeline** | `requireRole(['sales_director','sales_manager','sdr','admin'])` | `sales.access`, `sales.dashboard.page`, `sales.leads.page` | `admin`, `director`, `manager_director`, `sales_director`, `sales_manager`, `sdr` |
| **Prospect Create / Edit / Activity** | Role + `owner_id` / `getSalesManagerForSdr()` scope | `sales.access` + record-level `SalesScopeService` | `admin`, `sales_director`, `sales_manager` (self + mapped SDRs), `sdr` (own only) |
| **Convert Closed Won -> Client** | `isDirector \|\| isManager` (`!isSdr`) | `sales.access` + role check (`sales_director`, `sales_manager`, `admin`, `director`) | **Blocked for `sdr`** (exact legacy rule in `lead-view.php` line 66) |
| **Manager ↔ SDR Mapping** | `requireRole(['sales_director','admin'])` | `sales.access`, `sales.map.page` + Director/Admin role check | `admin`, `director`, `sales_director` |
| **Sales Targets & Commission %** | `requireRole(['admin','sales_director'])` | `sales.access`, `sales.targets.page` + Director/Admin role check for write | `admin`, `director`, `sales_director` (read-only scoped summary for Manager/SDR) |
