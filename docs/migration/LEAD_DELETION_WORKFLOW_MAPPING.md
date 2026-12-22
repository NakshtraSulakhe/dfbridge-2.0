# Lead Deletion Workflow Mapping (`leads-edit.php` + `functions.php`)

**Sources:** `modules/leads/leads-edit.php` (`240–268`), `includes/functions.php` (`5840–5930`)

## 1. Single-Lead Deletion Flow
1. **UI Visibility (`leads-edit.php:21, 791, 945`):** Delete button rendered only when `canDeleteLeadForUser($user)` is true (`admin`, `director`, `manager_director`, `operations_director`).
2. **Server Authorization (`leads-edit.php:245`, `functions.php:5846–5866`):** `canDeleteLeadForActor($actorId)` re-verifies the user's role in `users`.
3. **CSRF & Confirmation (`leads-edit.php:241–253`):** Validates `csrf_token` via `hash_equals` and requires `strtoupper(trim($_POST['confirm_text'])) === 'DELETE'`.
4. **Optional File Removal (`leads-edit.php:258`):** `delete_files=1` triggers disk unlinking of `leads.recording_path` and `lead_files.file_path` after transaction commit.
5. **Transaction (`functions.php:5894–5916`):**
   - `DELETE FROM lead_activity WHERE lead_id = ?`
   - `DELETE FROM lead_files WHERE lead_id = ?`
   - `DELETE FROM form_submissions WHERE lead_id = ?`
   - `DELETE FROM \`leads_<campaign_code>\` WHERE id = ? LIMIT 1` (resolved via `getCampaignLeadTableName($campaignId)`)
   - `DELETE FROM leads WHERE id = ? LIMIT 1`
6. **Soft Delete / Restore / Audit:** **None** — permanent hard delete, no reason field, and no persistent audit row (the lead's `lead_activity` is deleted).

## 2. Single Recording Removal (`my-leads.php:201–205`, `functions.php:6010–6036`)
- `deleteLeadRecording($leadId, $fileId, $actorId)` deletes `FROM lead_files WHERE id = ? AND lead_id = ? AND field_id = 'call_recording' LIMIT 1`, logs `recording_deleted` to `lead_activity`, and intentionally keeps the physical file on disk.
