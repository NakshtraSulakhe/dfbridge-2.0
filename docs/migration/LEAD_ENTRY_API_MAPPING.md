# Lead Entry API Mapping (M6A)

| Legacy PHP Target | NestJS Endpoint | Method | Required Permissions | Purpose |
|---|---|---|---|---|
| `modules/leads/agent.php` (campaign dropdown) | `/api/v1/leads/entry/campaigns` | `GET` | `leads.entry`, `leads.entry.page` | List authorized `Active`/`Live` campaigns with assigned form and dynamic table |
| `modules/leads/agent.php` (form loader) | `/api/v1/leads/entry/campaigns/:campaignId/form` | `GET` | `leads.entry`, `leads.entry.page` | Retrieve campaign metadata and parsed `forms.schema_json` fields |
| `modules/leads/check_duplicates.php` | `/api/v1/leads/entry/check-duplicate` | `POST` | `leads.entry`, `leads.entry.page`, `leads.check_duplicates.endpoint`, `leads.manage` | Run per-field duplicate limit checks & 90-day client `Delivered` domain suppression |
| `modules/leads/agent.php` (POST submit) | `/api/v1/leads/entry` | `POST` | `leads.entry`, `leads.entry.page` | Validate & persist lead (`multipart/form-data` or JSON) across all lead tables + files |
| `modules/files/download.php` | `/api/v1/leads/files/:fileId` | `GET` | `leads.view`, `leads.entry`, `leads.my`, `leads.manage`, `files.download.endpoint` | Authenticated download of lead recording or field attachment |
