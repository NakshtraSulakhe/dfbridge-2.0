# M6E-3 Scoped External API Implementation

**Date:** 2026-12-19  
**Legacy Replaced:** `api/get_lead.php`, `api/get_leads.php`, `api/get_clients.php`, `api/get_client_campaigns.php`, `api/get_recording.php`

## 1. Additive Schema
- Created idempotently via `CREATE TABLE IF NOT EXISTS external_api_keys` (no legacy tables modified):
  - `id`, `key_name`, `key_prefix`, `key_hash` (SHA-256 hex, unique), `client_id`, `campaign_ids_json`, `scopes_json`, `created_by`, `expires_at`, `revoked_at`, `last_used_at`, `created_at`.
  - Raw API keys are returned only once upon creation and never persisted in plaintext.

## 2. Endpoints (`apps/api/src/modules/leads/leads-external.controller.ts`)
- **Admin Key Management (`@RequireRole('admin')`):**
  - `POST /api/v1/external/keys`
  - `GET /api/v1/external/keys`
  - `PATCH /api/v1/external/keys/:id/revoke`
- **Scoped External Read APIs (Bearer / `X-API-Key` required, no wildcard CORS):**
  - `GET /api/v1/external/leads` (`leads:read`)
  - `GET /api/v1/external/leads/:ref` (`leads:read`)
  - `GET /api/v1/external/clients` (`clients:read`)
  - `GET /api/v1/external/clients/:clientCode/campaigns` (`clients:read`)
  - `GET /api/v1/external/recordings/:fileId` (`recordings:read`, streamed safely via `LeadStorageService.resolveDownload`)

## 3. Legacy Schema Parity Fixes
- `clients` query uses `website_domain` (legacy table has no `status` column).
- `campaigns` query uses `active` (legacy table has no `status` column).
- `leads` query aliases `contact_phone AS phone`.
