# Lead Management Legacy Source Inventory — M6 Phase 0

## 1. Legacy PHP Files (`../Demandflowbridge-main/`)
- `modules/leads/agent.php` (1092 lines) — Agent Lead Entry (`leads.entry.page`), dynamic form loading (`getFormForCampaign`), field normalization, strict select validation, recording upload (`uploadRecording`), per-field duplicate checks (`dfDuplicateValidateInput`), 90-day client domain suppression (`findClientDomainSuppressionLead`), `leads` + `form_submissions` + `upsertCampaignLeadRow()`.
- `modules/leads/my-leads.php` (574 lines) — My Leads (`leads.my.page`), agent/vendor-scoped lead listing and editing (`edit_lead`), file re-uploads (`saveLeadFieldFile`).
- `modules/leads/leads-edit.php` (1329 lines) — Manage Leads (`leads.list.page` / `leads.vendor.page`), admin/manager/QA filters, inline edit & QA updates, delete (`canDeleteLeadForUser`).
- `modules/leads/bulk-upload.php` (1919 lines) — Bulk Upload (`leads.bulk.page`), campaign template generation (`$getCampaignMeta`), CSV/XLSX parsing, batch + DB duplicate checks, `lead_upload_runs` (`262`) & `lead_upload_rejections` (`2398`), downloadable success/rejected reports.
- `modules/leads/check_duplicates.php` (60 lines) — Live AJAX duplicate check (`leads.check_duplicates.endpoint`, `findDuplicateLeads()`).
- `modules/leads/form-filler.php` (497 lines), `lead-details.php`, `get_lead_details.php`, `email-leads.php`, `export.php`, `leads-purge.php`.
- Related portal/API files: `modules/campaigns/campaign-leads.php`, `modules/clients/client-leads.php`, `modules/clients/client-lead-details.php`, `modules/vendors/vendor-leads.php`, `modules/dashboard/form-filler-dashboard.php`, `api/get_lead.php`, `api/get_leads.php`, `api/v1/lead.php`, `api/v1/webhook_lead.php`.

## 2. Core PHP Helpers (`../Demandflowbridge-main/includes/functions.php`)
- `getLeadById()` (`5413`), `getLeadByIdDynamic()` (`5434`), `updateLead()` (`5702`), `logLeadActivity()` (`5828`)
- `dfDuplicateValidateInput()` (`6286`), `dfDuplicateIncrementBatchCounts()` (`6328`), `extractDomain()` (`6344`), `findClientDomainSuppressionLead()` (`6358`)
- `getLeadSortSql()` (`17091`), `getLeads()` (`17118`), `getLeadsNoPagination()` (`17280`), `getLeadsCount()` (`17420`), `updateLeadQuality()` (`17460`)
- `upsertCampaignLeadRow()` (`5038`), `ensureCampaignLeadTable()` (`4951`)

## 3. Existing MySQL Tables & Verified Baseline Counts (`leads`)
- `leads`: **23,812** | `lead_files`: **19,383** | `lead_activity`: **117,428** | `lead_tags`: **1** | `tags`: **13**
- `lead_upload_runs`: **262** | `lead_upload_rejections`: **2,398** | `form_submissions`: **27,433** | `call_transcripts`: **1**
- Dynamic `leads_<campaign_code>` tables: **100** tables (`37–66` columns).
