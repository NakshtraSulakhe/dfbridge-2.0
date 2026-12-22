# M7B Final Permission Audit

**Date:** 2026-12-22  
**Legacy Reference:** `getQaVisibleCampaignIdsForUser()` (`includes/functions.php:5212`), `modules/qa/*.php`

- `admin`, `qa_director`, `qa_manager`: Global QA campaign visibility (`null` filter).
- `qa_agent`, `qa`: Scoped strictly to `qa_campaign_assignments.user_id = user.id`; cross-campaign requests throw `ForbiddenException` (`403`).
- `clientId` / `vendorId` actors & non-QA roles (`sdr`, etc.): Rejected with `ForbiddenException` (`403`) on all `/api/v1/qa/*` endpoints.
- Assignment & request resolution (`POST/DELETE /qa/assignments`, `PATCH /qa/assignment-requests/:id`): Restricted to `admin`, `qa_director`, `qa_manager`.
