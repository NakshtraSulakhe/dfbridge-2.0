# Lead Entry Form Mapping — M6 Phase 0

**Source:** `../Demandflowbridge-main/modules/leads/agent.php` (`1-240+`)

## 1. Lead Entry Workflow (Exact Legacy Sequence)
1. User selects authorized `campaign_id` -> `getFormForCampaign($campaignId)` loads `forms.schema_json` (blocks if no form assigned).
2. Renders visible fields (`visible !== false`) in schema order, plus recording upload (`$_FILES['recording']`, multiple or single).
3. Server normalizes posted `cf[key]` via `normalizeFieldKey()` and maps aliases (`first_name`, `last_name`, `job_title`, `email`, `linkedin_link`, `contact_phone`, `industry`, `company_linkedin`, `company_name`, `company_size`, `country`, `software_implementation_timeline`, `lead_comment`, `company_website`).
4. Validates `first_name` and `last_name` non-empty, `required` schema fields, and `valueInAllowedOptions()` for `select`/`radio`/`checkbox` (and `industry`/`company_size`/`country`).
5. Runs `dfDuplicateValidateInput()` (per-field `duplicate_check` + `accepted_duplicates` limit) and `findClientDomainSuppressionLead()` (90-day client-level domain suppression).
6. Uploads recording (`uploadRecording()`) and field-level `file_upload` attachments (`saveLeadFieldFile()` -> `lead_files`).
7. Generates `lead_id` (`LD` + `Ymd` + 6-char hex), inserts `leads`, inserts `form_submissions` (`data_json`), calls `upsertCampaignLeadRow()` into `leads_<campaign_code>`, and logs `lead_activity`.

## 2. Core Mapped Fields (`leads` + `cf[*]`)

| Field Key | Aliases Normalized | Type | Required | Table Target |
|---|---|---|---|---|
| `first_name` | `firstname`, `first`, `given_name` | Text | Yes | `leads.first_name` + `leads_<code` |
| `last_name` | `lastname`, `last`, `surname`, `family_name` | Text | Yes | `leads.last_name` + `leads_<code` |
| `job_title` | `jobtitle`, `title`, `designation`, `position`, `role` | Text | Schema | `leads.job_title` + `leads_<code` |
| `email` | `email_address`, `work_email` | Email | Schema | `leads.email` + `leads_<code` |
| `linkedin_link` | `linkedin_profile`, `linkedin_url`, `prospect_linkedin_link` | Text | Schema | `leads.linkedin_link` + `leads_<code` |
| `contact_phone` | `phone`, `phone_number`, `mobile`, `contact_number` | Text | Schema | `leads.contact_phone` + `leads_<code` |
| `company_name` | `company`, `organization`, `account_name` | Text | Schema | `leads.company_name` + `leads_<code` |
| `company_website` | `website`, `domain` | Text | Schema | `leads.company_website` + `company_domain` |
| `company_linkedin` | `company_linkedin_url`, `company_linkedin_link` | Text | Schema | `leads.company_linkedin` + `leads_<code` |
| `industry`, `company_size`, `country` | `employee_size`, `location_country` | Text/Select | Schema | `leads.*` (`valueInAllowedOptions` enforced) |
| `software_implementation_timeline` | `implementation_timeline`, `timeline` | Text/Select | Schema | `leads.software_implementation_timeline` |
| `lead_comment` | `comment`, `comments`, `notes` | Textarea | Schema | `leads.lead_comment` + `leads_<code` |
| `recording` | `$_FILES['recording']` | File (Audio) | Optional/Camp | `leads.recording_path` + `call_transcripts` queue |
| Dynamic `cf[key]` | Custom `forms.schema_json.fields` | Dynamic | Per schema | `form_submissions.data_json` + `leads_<code` |
