# Dynamic Form Implementation — Milestone 5B

- **Service & Controller:** `apps/api/src/modules/forms/forms.service.ts` & `forms.controller.ts`
- **Fingerprint Deduplication:** `computeFingerprint()` hashes normalized `schema_json` (`JSON.stringify`) with SHA-256 and uses `INSERT IGNORE INTO forms (name, fingerprint, schema_json, created_by)` followed by `SELECT id FROM forms WHERE fingerprint = ?`.
- **Validation:** `validateAndNormalizeSchema()` enforces snake_case `key` (`normalizeFieldKey()`), non-empty `label`, unique keys per form, and `accepted_duplicates >= 1` when `duplicate_check = true`.
- **Live Campaign Structural Lock:** `updateForm()` checks `campaign_forms` joined with `campaign_details.status = 'Live'`. When locked, adding/removing keys or changing `type`, `visible`, or `required` throws `409 ConflictException`.
- **Editable Copy (`create_editable_copy`):** `createEditableCopy()` validates `copyNonce` (`/^[A-Za-z0-9_-]{8,64}$/`), injects `meta: { copied_from, copy_nonce }` to produce a distinct SHA-256 fingerprint, and creates a new editable form.
