# Dynamic Form Legacy Mapping — M5 Phase 0

**Sources:** `forms-manage.php` (`1030` lines), `form-edit.php` (`448` lines), `includes/functions.php:10461-10643`  
**MySQL Tables:** `forms` (`27` rows: `id, name, fingerprint, schema_json, created_by, created_at`), `form_templates` (`0` rows), `campaign_forms` (`99` rows), `form_submissions` (`27,433` rows)

## 1. Form & Field Schema Structure (`forms.schema_json`)
- **Form Level:** `name` (`varchar(150)`), `fingerprint` (`char(64)` unique SHA-256 hash — `createOrReuseForm()` deduplicates identical schemas unless `meta.copy_nonce` is set), `schema_json` (`{ fields: [...], meta?: { copied_from, copy_nonce } }`).
- **Field Object Properties:**
  - `key`: Normalized snake_case (`[a-z0-9_]+`, unique within form; maps to column in `leads_<code`)
  - `label`: Display label (required)
  - `type`: `text`, `email`, `phone`, `number`, `date`, `textarea`, `select`, `radio`, `checkbox`, `file`
  - `required`: boolean
  - `visible`: boolean
  - `options`: string[] (for `select`, `radio`, `checkbox`; normalized via `getSelectOptionsByFormSchema()`)
  - `duplicate_check`: boolean (enables per-field duplicate limit check in `dfDuplicateValidateInput()`)
  - `accepted_duplicates`: integer `>= 1` (required when `duplicate_check = true`)

## 2. Form Actions (`forms-manage.php` & `form-edit.php`)
- `create_form` / `edit_form` -> validates unique normalized keys, `accepted_duplicates >= 1`, and Live-campaign lock (`$isLiveLocked`).
- `assign_form` -> `assignFormToCampaign($campaignId, $formId, $userId)` -> upserts `campaign_forms` + triggers `ensureCampaignLeadTable($campaignId)`.
- `copy_form` / `create_editable_copy` -> clones `schema_json` with `copied_from` + `copy_nonce` to bypass `fingerprint` collision.
