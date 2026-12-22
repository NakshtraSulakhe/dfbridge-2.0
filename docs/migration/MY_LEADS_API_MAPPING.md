# My Leads, Details & Edit API Mapping (M6B)

| Legacy PHP Target | NestJS Endpoint | Method | Required Permissions | Purpose |
|---|---|---|---|---|
| `modules/leads/my-leads.php` (GET list) | `/api/v1/leads/my` | `GET` | `leads.my`, `leads.my.page` | Scoped My Leads directory with filters, sorting & pagination |
| `modules/leads/lead-details.php` / `get_lead_details.php` | `/api/v1/leads/:id` | `GET` | `leads.details.page`, `leads.view`, `leads.my`, `leads.manage`, `qa.access` | Lead detail payload (`leads`, `leads_*`, `form_submissions`, `lead_files`, gated `lead_activity`) |
| `modules/leads/my-leads.php` (`action=edit_lead`) | `/api/v1/leads/:id` | `PATCH` | `leads.my`, `leads.my.page`, `leads.manage` | Permitted lead edit across core + dynamic tables + file replacement |
| `modules/files/download.php` | `/api/v1/leads/files/:fileId` | `GET` | `leads.view`, `leads.entry`, `leads.my`, `leads.manage`, `files.download.endpoint` | Strict owner/vendor/client/privileged authenticated file download |
