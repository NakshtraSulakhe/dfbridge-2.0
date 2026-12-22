# M6F Legacy Source Inventory — Lead Purge & Deletion

**Date:** 2026-12-19  
**Audit Mode:** Read-Only Phase 0 (`../Demandflowbridge-main`, `leads` MySQL)

| File | Lines / Symbols | Purpose |
|---|---|---|
| `modules/leads/leads-purge.php` | Lines `1–172` | Global "Delete All Leads" page (`requirePermissionOrRole('leads.purge.page', [])`); wipes `lead_activity`, `lead_files`, `form_submissions`, `leads`, and all `leads_<campaign_code>` tables |
| `modules/leads/leads-edit.php` | Lines `21`, `240–268`, `791`, `945`, `989–992`, `1304–1307` | Single-lead deletion (`action=delete_lead`) from the lead management table/modal |
| `includes/functions.php` | `canDeleteLeadForUser()` (`5840–5844`), `canDeleteLeadForActor()` (`5846–5866`), `deleteSingleLead()` (`5868–5930`) | Role check (`admin`, `director`, `manager_director`, `operations_director`) and transactional single-lead hard delete |
| `includes/functions.php` | `deleteLeadRecording()` (`6010–6036`) | Deletes a single `call_recording` row from `lead_files` and logs `recording_deleted` to `lead_activity` (does not unlink physical file) |
| `modules/leads/my-leads.php` | Lines `201–205` | Calls `deleteLeadRecording()` when removing a recording during agent edit |
| `config/access/manifest.php` | Lines `26` (`leads.purge`), `145` (`leads.purge.page`) | Defines permission key `leads.purge` and route matcher `#^leads/(purge|leads-purge)(?:\.php)?$#` |
| `includes/auth.php` | Line `1396` | Maps `/leads/purge` / `leads-purge.php` to `leads.purge` |
| `modules/sales/leads.php` | Lines `37–59`, `420` | Separate Sales CRM prospect deletion (`deleteSalesLead()`, already migrated in M3A — **out of scope** for M6F) |
