# Suppression Workflow Mapping (M6C)

| Legacy PHP / MySQL Behavior | M6C Implementation | Rules Preserved |
|---|---|---|
| Automatic 90-day client `Delivered` domain suppression (`findClientDomainSuppressionLead`) | `LeadsDuplicatesService.checkDomainSuppression` & `LeadsEntryService` | Resolves `client_id` from `campaign_details`; blocks/flags if `l.client_delivery_status = 'Delivered'`, `LOWER(TRIM(l.company_domain)) = ?`, and `COALESCE(qa_updated_at, updated_at_utc, created_at_utc, created_at) >= (UTC_TIMESTAMP() - INTERVAL 90 DAY)`. |
| Active suppression list visibility | `LeadsDuplicatesService.listSuppressionEntries` (`GET /leads/suppression`) | No separate suppression table exists in legacy MySQL; derived directly from `leads` + `campaign_details` + `clients`. Clients see only their own `client_id`; vendors are blocked (`403`). |
| Campaign suppression file metadata (`campaign_details.suppression_path`) | `campaign_files[]` in `GET /leads/suppression` | Surfaces campaigns with configured suppression files without exposing raw server filesystem paths. |
