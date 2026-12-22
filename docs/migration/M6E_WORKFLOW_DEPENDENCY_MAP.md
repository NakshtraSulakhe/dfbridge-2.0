# M6E Workflow Dependency Map (Phase 0)

- **Upstream Dependencies (Complete / Verified):**
  - `M1` Auth, RBAC (`@dfbridge/permissions`), BullMQ `exports` queue
  - `M4` Clients & Portal (`client_id`, `client_code`, confidentiality)
  - `M5` Campaigns & Dynamic Forms (`DynamicTableService`, `forms.schema_json`, `campaign_details`)
  - `M6A–M6D` Lead Entry, My Leads, Duplicate/Suppression, Bulk Upload (`leads`, `form_submissions`, `lead_files`, `lead_activity`)
- **Downstream Dependencies (Future Milestones):**
  - `M7` QA & AI Transcription: Owns full `qa_status` review & `Qualified` -> `Delivered` transition (`qa/action.php`)
  - `M9` Revenue & Invoices: Uses `client_delivery_status = 'Delivered'` / `'Accepted'` + campaign CPL for billing & commissions
