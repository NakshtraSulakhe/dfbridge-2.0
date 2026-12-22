# M7B QA Permission Tests

- `sdr` & `client_id` IDOR actors rejected with `ForbiddenException` (`403`) on `getDashboard`.
- `qa_agent` restricted to assigned `qa_campaign_assignments` (`0` leads when unassigned; `ForbiddenException` on cross-campaign filter).
- `qa_agent` rejected (`403`) on `assignQaUser` and `resolveAssignmentRequest`.
