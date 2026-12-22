# M7A QA Business Rule Mapping

**Sources:** `modules/qa/action.php`, `includes/functions.php` (`getQaVisibleCampaignIdsForUser`, `updateLeadQuality`)

1. **Queue Entry:** Newly submitted leads enter `leads` with `qa_status = 'Pending'` and `client_delivery_status = 'Pending'`.
2. **Campaign Visibility:** `getQaVisibleCampaignIdsForUser($userId, $role)` + `getTeamVisibleCampaignIdsForUser()` restricts QA agents to assigned campaigns (`qa_campaign_assignments` / team mappings), while `admin` and `qa_director` see all campaigns.
3. **Quality Update (`updateLeadQuality()`):** Updates `leads` (`qa_status`, `qa_comment`, `qa_client_comment`, `client_delivery_status`, `qa_reviewed_by`, `qa_updated_at`), syncs `leads_<campaign_code>`, and inserts a row into `qa_audit_logs` with `prev_status`.
4. **Rework Task Creation (`action.php:76–86`):** When `qa_status === 'Rework Needed'` and `agent_id > 0`, creates an open `'QA Task'` in `tasks` if one is not already open.
5. **Delivery Handoff:** Leads marked `Qualified` with `client_delivery_status = 'Delivered'` become eligible for client portal visibility and 90-day domain suppression.
