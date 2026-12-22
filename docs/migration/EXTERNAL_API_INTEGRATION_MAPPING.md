# External API Integration Mapping (M6E Phase 0)

| Endpoint | Methods | Legacy Auth | Parameters / Payload | Security & 2.0 Migration Plan |
|---|---|---|---|---|
| `api/get_lead.php` (`get_leads.php`, `api/v1/lead.php`) | `GET`, `POST`, `OPTIONS` | **NONE** (`CORS *`, unauthenticated!) | `client_code`/`client_id`, `lead_id`/`id`/`ref`, `campaign_id`, `qa_status`, `client_delivery_status`, `date_from`/`date_to`/`days`/`period`, `search`/`q`, `page`, `limit` (`<= 1000`) | **CRITICAL:** Legacy exposes full lead PII + dynamic fields + recording URLs without auth. In 2.0, require scoped API Key / Bearer token bound to `client_id` or internal service role + audit logging. |
| `api/get_clients.php` (`get_client_campaigns.php`, `api/v1/clients.php`) | `GET`, `POST`, `OPTIONS` | **NONE** (`CORS *`, unauthenticated!) | `client_code`/`client_id`, `search`/`q`, `status`, `page`, `limit` | Require authenticated API Key / Bearer token + client confidentiality rules. |
| `api/get_recording.php` | `GET`, `OPTIONS` | **NONE** (`CORS *`, unauthenticated!) | `id`/`file_id` or `file`/`path` (`uploads/` prefix check) | Replace with authenticated `LeadStorageService` streaming (`/api/v1/leads/files/:fileId`) or signed short-lived token. |

*Live remote external consumer verification: **NOT TESTED / BLOCKED** (no external consumer credentials or remote endpoints configured in local dev).*
