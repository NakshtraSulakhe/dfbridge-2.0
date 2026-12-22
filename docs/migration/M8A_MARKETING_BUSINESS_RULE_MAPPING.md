# M8A Marketing Business Rule Mapping

**Date:** 2026-12-22

1. **Email Bounce Auto-Disqualification:** Setting `email_status = 'Bounced'` in `email-leads.php` automatically disqualifies the lead (`qa_status = 'Disqualified'`) with `qa_comment = 'Email bounced: ...'`.
2. **QA Qualification vs Client Delivery:** `qa_status = 'Qualified'` does **not** automatically set `client_delivery_status = 'Delivered'`. Delivery is an explicit downstream step.
3. **90-Day Suppression:** `client_delivery_status = 'Delivered'` triggers the 90-day client domain suppression rule (verified in M6A/M6C).
4. **Campaign Visibility:** `getOpsVisibleCampaignIdsForUser($userId, $role)` restricts non-admin/director users to their assigned campaigns.
