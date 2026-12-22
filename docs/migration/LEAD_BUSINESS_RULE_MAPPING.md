# Lead Business Rule Mapping — M6 Phase 0

| Legacy Rule | PHP Function / File | Database Source | Parity Requirement |
|---|---|---|---|
| **Lead ID generation** | `agent.php:53` | `leads.lead_id` | `'LD' + YYYYMMDD + 6-char uppercase hex` |
| **Alias & schema normalization** | `agent.php:55-103`, `normalizeFieldKey()` | `forms.schema_json` | Maps field aliases to canonical `leads` columns + dynamic `leads_<code` |
| **Strict select validation** | `valueInAllowedOptions()` (`agent.php:130-142`) | `forms.schema_json` | Rejects values outside `options` for `select`/`radio`/`checkbox` |
| **Dual-write lead persistence** | `agent.php`, `upsertCampaignLeadRow()` (`functions.php:5038`) | `leads`, `form_submissions`, `leads_<campaign_code>` | Writes core `leads` row, JSON `form_submissions`, and `leads_<code` row |
| **Lead edit ownership** | `my-leads.php:37-49`, `leads-edit.php:42-48` | `leads.agent_id`, `vendor_id` | Agents edit own leads only; `vendor_admin` scoped to `vendor_id`; `vendor_user` to `agent_id` |
| **Activity audit trail** | `logLeadActivity()` (`functions.php:5828`) | `lead_activity` (`117,428` rows) | Logs every create, update, assignment, and QA transition |
| **Form-filler updates** | `form-filler.php:16-75` | `leads.form_done`, `form_filled_time`, `ip_address` | Sets/clears `form_filled_time` when `form_done` toggles `Yes`/`No` |
