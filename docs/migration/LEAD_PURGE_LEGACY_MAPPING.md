# Lead Purge Legacy Mapping (`leads-purge.php`)

**Source:** `../Demandflowbridge-main/modules/leads/leads-purge.php` (lines `1–172`)

| Aspect | Legacy Behavior |
|---|---|
| Permission Guard | `requirePermissionOrRole('leads.purge.page', [])` (line `5`) |
| CSRF Protection | `ensureCsrfToken()` + `hash_equals($_SESSION['csrf_token'], $_POST['csrf_token'])` (lines `6`, `45–48`) |
| Scope | **Global all-leads wipe only** — no campaign filter, no client filter, no date range, no batch selection |
| Confirmation | Exact case-insensitive string match `strtoupper(trim($_POST['confirm'])) === 'DELETE ALL'` (lines `50–53`) |
| Reason / Justification | **None** — no reason field collected or required |
| File Deletion Option | Optional checkbox `delete_files=1` collects `leads.recording_path` and `lead_files.file_path` before transaction and unlinks files after commit (lines `55–72`, `92–102`) |
| SQL Execution | Single MySQL transaction (`$conn->begin_transaction()`): `DELETE FROM lead_activity`, `DELETE FROM lead_files`, `DELETE FROM form_submissions`, `DELETE FROM leads`, and `DELETE FROM \`$tn\`` for every `leads_<campaign_code>` table (lines `74–83`) |
| Soft Delete / Restore | **None** — permanent hard delete, irreversible |
| Audit Logging | **None** — `lead_activity` is wiped and no `dbms_audit_logs` entry is written |
