# Bulk Upload API Mapping (M6D)

| Legacy PHP Target (`modules/leads/bulk-upload.php`) | NestJS Endpoint | Method | Required Permissions | Purpose |
|---|---|---|---|---|
| Campaign dropdown | `/api/v1/leads/bulk-upload/campaigns` | `GET` | `leads.bulk_upload`, `leads.bulk.page` | List authorized `Active`/`Live` campaigns with assigned forms |
| `?action=meta&campaign_id=...` | `/api/v1/leads/bulk-upload/campaigns/:campaignId/meta` | `GET` | `leads.bulk_upload`, `leads.bulk.page` | Return 15 base fields, visible custom fields, option map & duplicate rules |
| `?action=template&campaign_id=...&format=xlsx\|csv` | `/api/v1/leads/bulk-upload/campaigns/:campaignId/template` | `GET` | `leads.bulk_upload`, `leads.bulk.page` | Download campaign-specific XLSX or CSV template |
| `POST bulk-upload.php` | `/api/v1/leads/bulk-upload` | `POST` | `leads.bulk_upload`, `leads.bulk.page` | Upload `.csv`/`.xlsx`/`.xls` + optional `.zip` with partial-success processing |
| Upload runs history table | `/api/v1/leads/bulk-upload/runs` | `GET` | `leads.bulk_upload`, `leads.bulk.page` | List `lead_upload_runs` scoped to uploader or privileged roles |
| Rejected report download | `/api/v1/leads/bulk-upload/runs/:runId/rejections` | `GET` | `leads.bulk_upload`, `leads.bulk.page` | Download CSV/XLSX rejection report with formula neutralization |
