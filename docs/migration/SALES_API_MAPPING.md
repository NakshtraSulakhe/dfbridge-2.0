# Sales API Mapping — Legacy PHP to NestJS `/api/v1/sales/*`

| Legacy PHP Endpoint / Page | Method & NestJS Route | Controller | Auth / Permission Guard | Purpose |
|---|---|---|---|---|
| `modules/sales/index.php` | `GET /api/v1/sales/dashboard` | `SalesTargetsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Scoped pipeline KPIs, stage counts, recent activities |
| `modules/sales/manager-map.php` (GET) | `GET /api/v1/sales/hierarchy` | `SalesHierarchyController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Directors, managers, SDRs, mappings, sales teams |
| `modules/sales/manager-map.php` (POST) | `PUT /api/v1/sales/hierarchy/manager-map` | `SalesHierarchyController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Director/Admin | Replace SDR assignments for a manager |
| `modules/sales/leads.php` | `GET /api/v1/sales/prospects` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Scoped, paginated (`perPage=25`) prospect listing with `q`, `status`, `priority`, `due` |
| `modules/sales/leads.php` (dup modal) | `POST /api/v1/sales/prospects/check-duplicate` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Check duplicate `company_name`, `website_domain`, `contact_email`, `linkedin_url` |
| `modules/sales/lead-create.php` | `POST /api/v1/sales/prospects` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Create prospect (18 fields) + initial activity |
| `modules/sales/lead-view.php` (GET) | `GET /api/v1/sales/prospects/:id` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Scope | Prospect detail + activity timeline |
| `modules/sales/lead-view.php` (edit) | `PATCH /api/v1/sales/prospects/:id` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Scope | Update prospect fields within scope |
| `modules/sales/lead-view.php` (activity) | `POST /api/v1/sales/prospects/:id/activities` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Scope | Log activity, update status & `next_follow_up_at` |
| `modules/sales/lead-view.php` (convert) | `POST /api/v1/sales/prospects/:id/convert` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` (blocks `sdr`) | Transactional Closed-Won conversion to Client |
| `modules/sales/leads.php` (delete) | `DELETE /api/v1/sales/prospects/:id` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Scope | Delete prospect within scope |
| `modules/sales/accounts.php` | `GET /api/v1/sales/accounts` | `ProspectsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Scope | Converted Closed-Won client accounts list |
| `modules/sales/targets.php` (GET) | `GET /api/v1/sales/targets` | `SalesTargetsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` | Monthly targets, commission %, FX rate, revenue progress |
| `modules/sales/targets.php` (POST) | `POST /api/v1/sales/targets` | `SalesTargetsController` | `JwtAuthGuard`, `PermissionsGuard`, `sales.access` + Director/Admin | Upsert monthly target & commission % |
