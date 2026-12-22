# Campaign & Forms UI Mapping — Milestone 5

| Legacy PHP Page | New Next.js Route | Key Components |
|---|---|---|
| `modules/campaigns/campaign-dashboard.php` | `/campaigns` (`apps/web/src/app/campaigns/page.tsx`) | Status KPIs, lead totals, Recent Campaigns table |
| `modules/campaigns/campaigns-manage.php` | `/campaigns/list` (`apps/web/src/app/campaigns/list/page.tsx`) | Status tabs, search/date filters, CPL-masked table, inline status switcher, pagination |
| `modules/campaigns/campaign-create.php` | `/campaigns/create` (`apps/web/src/app/campaigns/create/page.tsx`) | Live `TG-*` code preview, financials (Admin/Director), 7 targeting criteria, custom specs repeater |
| `modules/campaigns/campaign-details.php` | `/campaigns/[id]` (`apps/web/src/app/campaigns/[id]/page.tsx`) | Lead stats cards, config & targeting, status switcher, notes form & timeline |
| `modules/campaigns/campaign-allocation.php` | `/campaigns/allocation` (`apps/web/src/app/campaigns/allocation/page.tsx`) | Team checkboxes (`team_campaigns`) & Operations User checkboxes (`operations_campaign_assignments`) |
| `modules/forms/forms-manage.php` & `form-edit.php` | `/forms` (`apps/web/src/app/forms/page.tsx`) | Saved Forms list, schema field editor, Live-lock banner, `Create Editable Copy`, `Assign to Campaign` modal |
