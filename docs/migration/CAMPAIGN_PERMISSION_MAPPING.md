# Campaign Permission Mapping — M5 Phase 0

**Source:** `../Demandflowbridge-main/config/access/manifest.php` & `modules/campaigns/*.php`, `modules/forms/*.php`

| Permission / Route Key | Allowed Roles / Rules | Scope / Confidentiality Notes |
|---|---|---|
| `campaigns.dashboard` / `campaigns.dashboard.page` | Admin, Director, Operations, Sales | Campaign dashboard metrics |
| `campaigns.view` / `campaigns.list.page` | Internal campaign viewers (`campaigns-manage.php`) | Client users redirected to `client-campaigns`; `$canViewFinancials` hides CPL from Ops |
| `campaigns.manage` / `campaigns.create.page` / `campaigns.manage_details.page` | `admin`, `director`, `manager_director`, `sales_director`, `sales_manager`, `operations_director`, `operations_manager` | CPL create/edit restricted to Admin/Director (`campaign-create.php:77`) |
| `campaigns.allocation.page` | `admin`, `operations_director`, `operations_manager` | `campaign-allocation.php:5` — Team & Ops user assignment |
| `campaigns.export` / `campaigns.export.page` | `admin`, `director`, `operations_*`, `sales_*` | Campaign export |
| `campaigns.details.page` (`campaign-details.php`) | Managers, Ops, QA (assigned), SDR (assigned), Email Marketing, Form Filler | Non-managers only see `Live` or assigned campaigns |
| `forms.manage` / `forms.manage.page` (`forms-manage.php`, `form-edit.php`) | `admin`, `director`, `manager_director`, `sales_director`, `sales_manager`, `operations_director`, `operations_manager` (`form-edit.php` excludes `operations_manager`) | Live-locked forms cannot mutate schema |
