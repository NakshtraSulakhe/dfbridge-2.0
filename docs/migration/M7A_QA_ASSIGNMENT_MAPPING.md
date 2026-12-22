# M7A QA Assignment Mapping

**Sources:** `modules/qa/assignments.php`, `modules/qa/request-assignment.php`

- **Authorized Roles:** `admin`, `qa_director`, `qa_manager` (`requireRole(['admin','qa_director','qa_manager'])`).
- **Tables:** `qa_campaign_assignments` (`campaign_id`, `user_id`, `assigned_by`, `assigned_at`) and `qa_assignment_requests` (`requested_by`, `message`, `status`, `resolved_by`, `resolved_at`).
- **Workflow:** QA agents without campaign access can submit an assignment request (`qa_assignment_requests.status = 'Open'`). Admins/QA Managers assign one or more QA users to a campaign and resolve open requests.
