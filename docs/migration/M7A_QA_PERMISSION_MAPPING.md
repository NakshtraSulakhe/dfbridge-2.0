# M7A QA Permission Mapping

**Sources:** `config/access/manifest.php` (`34–35`, `148–149`), `packages/permissions/src/manifest.ts`, `modules/qa/*.php`

| Permission / Route | Allowed Roles | Scope / IDOR Rule |
|---|---|---|
| `qa.access` / `qa.dashboard.page` | `admin`, `qa_director`, `qa_manager`, `qa_agent` | `qa_director`/`admin` see all campaigns; `qa_agent` scoped to `getQaVisibleCampaignIdsForUser()` |
| `qa.audit.page` (`modules/qa/audit.php`) | `admin`, `qa_director`, `qa_manager`, `qa_agent` | Must verify campaign assignment before viewing or acting on a lead |
| `qa.action.endpoint` (`modules/qa/action.php`) | `qa.*` + `leads.list.page` (for Manage Leads inline status) | Server-side campaign visibility check (`403` if unassigned) |
| `qa.assignments` (`modules/qa/assignments.php`) | `admin`, `qa_director`, `qa_manager` | Manage `qa_campaign_assignments` & `qa_assignment_requests` |
| `transcript_action.php` (`test_format`) | `admin`, `qa_director`, `qa_manager` | CSRF + role check |
