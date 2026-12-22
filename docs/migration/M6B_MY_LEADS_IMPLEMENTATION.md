# M6B My Leads, Lead Details & Editing Implementation

## Scope
Milestone 6B implements **My Leads (`/leads/my`)**, **Lead Details (`/leads/[id]`)**, and **Permitted Lead Editing (`PATCH /api/v1/leads/:id`)** while deferring M6C duplicate/suppression enhancements, M6D bulk upload, QA workflow, and export to later phases.

## Implemented Components
- **Backend Service (`apps/api/src/modules/leads/leads-my.service.ts`):**
  - `listMyLeads`: Preserves legacy `my-leads.php` + `getLeads()` ownership scoping (`agent_id` for agents/non-admins, `vendor_id` for `vendor_admin`, `vendor_id + agent_id` for `vendor_user`, full access for `admin`), 6 filter controls (`campaign_id`, `search`, `qa_status`, `date_from`, `date_to`, `per_page`), sortable columns, and pagination.
  - `getLeadDetails`: Implements `canUserAccessLead()` parity across agent, vendor, client (`Pending` blocked), QA, ops/email-marketing, and privileged internal roles; resolves `leads_<campaign_code>` via `DynamicTableService`, assigned form schema, latest `form_submissions`, `lead_files` (with authenticated `/api/v1/leads/files/:id` URLs, never exposing physical `file_path`), and role-gated `lead_activity` timeline.
  - `updateLead`: Enforces legacy edit lock (`Pending` or `Rework Needed` only for non-admins), validates required fields and `valueInAllowedOptions()`, keeps ownership/campaign/lead_id/qa_status/form_done locked, and atomically updates `leads`, `form_submissions`, `leads_<campaign_code>`, `lead_files`, and `lead_activity` inside `withTransaction` with rollback file cleanup.
- **Controller & Storage Hardening:**
  - `apps/api/src/modules/leads/leads.controller.ts`: Added `GET /leads/my`, `GET /leads/:id`, `PATCH /leads/:id` (with `GET /leads/my` and `GET /leads/files/:fileId` registered before `:id`).
  - `apps/api/src/modules/leads/lead-storage.service.ts` & `leads-entry.service.ts`: Tightened `getAuthorizedLeadFile()` to enforce strict agent/vendor/client ownership rather than campaign-only checks.
- **Frontend Pages:**
  - `apps/web/src/app/leads/my/page.tsx`: 8-column legacy table (`SR No.`, `Date`, `Lead`, `Contact`, `Company`, `Campaign`, `QA / Comments`, `Actions`), responsive mobile cards, 6-control filter bar, sorting, and pagination.
  - `apps/web/src/app/leads/[id]/page.tsx`: Full lead detail view + inline permitted edit mode (`?edit=1`), dynamic form fields, attachment/recording downloads, and role-gated activity timeline.
