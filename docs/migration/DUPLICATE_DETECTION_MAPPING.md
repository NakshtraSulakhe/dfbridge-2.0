# Duplicate Detection Mapping (M6C)

| Legacy PHP (`includes/functions.php`, `check_duplicates.php`) | NestJS M6C Implementation | Behavior & Parity |
|---|---|---|
| `findDuplicateLeads()` | `LeadsDuplicatesService.searchDuplicates` (`POST /leads/duplicates/search`) | Matches `first_name`, `last_name`, `email` (exact + `@domain`), `company_name`, `search`; scopes to `d.client_id` when `campaign_id > 0` or global (`all_data`) for privileged roles; masks cross-agent PII. |
| `dfDuplicateValidateInput()` + `dfNormalizeDuplicateValue()` | `LeadsEntryService.runDuplicateAndSuppressionChecks` + `GET_LOCK('df_lead_dup_<campaignId>', 10)` | Normalizes email, domain/URL, phone (digits), and whitespace; prevents concurrent duplicate submission races via MySQL advisory lock. |
| `leads.qa_status = 'Duplicate/Supp'` | `LeadsDuplicatesService.listDuplicateQueue` (`GET /leads/duplicates/queue`) | Uses exact MySQL `leads.qa_status` ENUM value `'Duplicate/Supp'` with role/vendor/client/agent isolation. |
| QA/Admin duplicate override | `LeadsDuplicatesService.resolveDuplicateLead` (`PATCH /leads/duplicates/:id/resolve`) | Restricted to `admin`, `director`, `manager_director`, `operations_*`, `qa*`; updates `leads` + `leads_<campaign_code>` + `qa_audit_logs` + `lead_activity`. |
