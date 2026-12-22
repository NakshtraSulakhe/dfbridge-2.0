# M6 Phase 0 Audit Report — Lead Management

**Status:** Phase 0 Read-Only Legacy Inspection **COMPLETE** (Implementation **NOT STARTED**, awaiting approval).

## Summary of Findings
1. **PHP Surface Inspected:** `modules/leads/{agent,my-leads,leads-edit,bulk-upload,check_duplicates,form-filler,lead-details,get_lead_details,email-leads,export,leads-purge}.php`, `modules/campaigns/campaign-leads.php`, `modules/clients/client-leads.php`, `modules/vendors/vendor-leads.php`, `api/{get_lead,get_leads}.php`, `api/v1/{lead,webhook_lead}.php`, `includes/functions.php`, and `config/access/manifest.php`.
2. **Database Inspected (`leads`, Read-Only):** `leads` (`23,812`), `lead_files` (`19,383`), `lead_activity` (`117,428`), `lead_tags` (`1`), `tags` (`13`), `lead_upload_runs` (`262`), `lead_upload_rejections` (`2,398`), `form_submissions` (`27,433`), `call_transcripts` (`1`), and all **100** dynamic `leads_*` tables (`37–66` cols).
3. **Critical Rules Captured:**
   - Dual/triple write on lead creation (`leads` + `form_submissions` + `leads_<campaign_code>` via `upsertCampaignLeadRow()`).
   - Per-field `accepted_duplicates` (`dfDuplicateValidateInput`) + 90-day client `Delivered` domain suppression (`findClientDomainSuppressionLead`).
   - Partial-success bulk import (`lead_upload_runs` + `lead_upload_rejections`) suited for BullMQ `lead-imports` queue.
   - Strict IDOR scoping on `my-leads` (`agent_id` / `vendor_id`) and `client-leads` (`client_id`).
4. **Readiness:** M6 is ready for implementation once Phase 0 is approved.
