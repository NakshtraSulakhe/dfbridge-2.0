# Campaign & Dynamic Forms API Mapping — Milestone 5

| Legacy PHP Endpoint / Page | NestJS Endpoint | Controller | Auth / Permission Guard |
|---|---|---|---|
| `campaigns-manage.php` (GET) | `GET /api/v1/campaigns` | `CampaignsController` | `campaigns.view`, `campaigns.manage`, `campaigns.list.page` |
| `campaign-dashboard.php` | `GET /api/v1/campaigns/dashboard` | `CampaignsController` | `campaigns.dashboard`, `campaigns.dashboard.page`, `campaigns.view` |
| `campaign-form-options-source.php` | `GET /api/v1/campaigns/options` | `CampaignsController` | `campaigns.view`, `campaigns.manage`, `campaigns.create.page` |
| `campaign-create.php?action=code_preview` | `GET /api/v1/campaigns/code-preview` | `CampaignsController` | `campaigns.manage`, `campaigns.create.page` |
| `campaign-details.php` | `GET /api/v1/campaigns/:id` | `CampaignsController` | `campaigns.view`, `campaigns.manage`, `campaigns.details.page` |
| `campaign-create.php` (POST) | `POST /api/v1/campaigns` | `CampaignsController` | `campaigns.manage`, `campaigns.create.page` |
| `campaign-edit.php` (POST) | `PATCH /api/v1/campaigns/:id` | `CampaignsController` | `campaigns.manage`, `campaigns.manage_details.page` |
| `campaigns-manage.php` (`update_status`) | `PATCH /api/v1/campaigns/:id/status` | `CampaignsController` | `campaigns.manage`, `campaigns.list.page` |
| `campaign-details.php` (`add_note`) | `POST /api/v1/campaigns/:id/notes` | `CampaignsController` | `campaigns.manage`, `campaigns.details.page` |
| `campaign-allocation.php` (GET) | `GET /api/v1/campaigns/:id/allocation` | `CampaignsController` | `campaigns.manage`, `campaigns.allocation.page` |
| `campaign-allocation.php` (POST) | `PUT /api/v1/campaigns/:id/allocation` | `CampaignsController` | `campaigns.manage`, `campaigns.allocation.page` |
| `campaign_daily_targets` | `PUT /api/v1/campaigns/:id/daily-targets` | `CampaignsController` | `campaigns.manage`, `campaigns.allocation.page` |
| `forms-manage.php` (GET) | `GET /api/v1/forms` | `FormsController` | `forms.manage`, `forms.manage.page` |
| `form-edit.php` (GET) | `GET /api/v1/forms/:id` | `FormsController` | `forms.manage`, `forms.manage.page` |
| `forms-manage.php` (`create_form`) | `POST /api/v1/forms` | `FormsController` | `forms.manage`, `forms.manage.page` |
| `form-edit.php` (POST) | `PATCH /api/v1/forms/:id` | `FormsController` | `forms.manage`, `forms.manage.page` |
| `form-edit.php` (`create_editable_copy`) | `POST /api/v1/forms/:id/copy` | `FormsController` | `forms.manage`, `forms.manage.page` |
| `forms-manage.php` (`assign_form`) | `POST /api/v1/forms/:id/assign` | `FormsController` | `forms.manage`, `campaigns.manage` |
| `getSalesRevenueProgress()` | `GET /api/v1/sales/revenue-progress` | `SalesTargetsController` | `sales.access`, `sales.targets.page` |
