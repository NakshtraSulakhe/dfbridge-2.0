# M6A Lead Entry Implementation

## Scope
Milestone 6A implements **Agent Lead Entry** in DemandFlow Bridge 2.0 while leaving My Leads (`/leads/my`), Manage Leads (`/leads`), Bulk Upload (`/leads/bulk-upload`), Lead Editing, QA, and Export out of scope for subsequent M6 phases.

## Implemented Components
- **Backend Storage (`apps/api/src/modules/leads/lead-storage.service.ts`):**
  - `LeadStorageService` with safe local storage root (`process.env.UPLOAD_ROOT || storage/lead_files`), path-traversal validation, extension allowlists, size limits (`50 MB` for recordings, `15 MB` for field attachments), generated non-predictable filenames, rollback compensation cleanup (`deleteFiles`), and authenticated streaming download (`resolveDownload`).
- **Backend Entry Engine (`apps/api/src/modules/leads/leads-entry.service.ts`):**
  - `LeadsEntryService` extending `BaseRepository` (`mysql2/promise`, no ORM).
  - Resolves authorized `Active`/`Live` campaigns via `campaign_user_assignments`, `operations_campaign_assignments`, `team_campaigns` + `team_members`, `vendor_campaign_map`, or privileged operations/admin roles.
  - Verifies assigned form (`campaign_forms` + `forms.schema_json`) and existing dynamic `leads_<campaign_code>` table (`DynamicTableService.resolveTableName`).
  - Normalizes `cf[key]` and legacy field aliases (`first_name`, `last_name`, `email`, `phone`, `linkedin_link`, `company_name`, `company_size`, `industry`, `country`, `company_website`, `company_domain`, `company_linkedin`, `lead_comment`, `software_implementation_timeline`).
  - Enforces required fields, `valueInAllowedOptions()` for `select`/`radio`, per-field duplicate limits (`dfNormalizeDuplicateValue`, `accepted_duplicates`), and 90-day client `Delivered` domain suppression under a MySQL advisory lock (`GET_LOCK('df_lead_dup_<campaignId>', 10)`).
  - Persists `LD<YYYYMMDD><6HEX>` across `leads`, `form_submissions`, `leads_<campaign_code>`, `lead_activity` (`lead_created`), and `lead_files` inside `withTransaction`.
- **Backend Controller & Module (`apps/api/src/modules/leads/leads.controller.ts`, `leads.module.ts`):**
  - Exposes `/api/v1/leads/entry/campaigns`, `/api/v1/leads/entry/campaigns/:campaignId/form`, `/api/v1/leads/entry/check-duplicate`, `/api/v1/leads/entry`, and `/api/v1/leads/files/:fileId` guarded by `@RequirePermission(...)`.
  - Registered in `apps/api/src/app.module.ts`.
- **Frontend Page (`apps/web/src/app/leads/entry/page.tsx`):**
  - Renders `/leads/entry` inside `AppShell` using `@dfbridge/ui` Neumorphism Light/Dark components (`PageHeader`, `Card`, `Select`, `Input`, `Checkbox`, `Badge`, `Button`), conditional visibility evaluation, file/recording upload inputs, live duplicate/suppression checks, double-submit prevention, and confirmation banner.
  - Updated `apps/web/src/lib/api-client.ts` to omit `Content-Type: application/json` when `body instanceof FormData`.
