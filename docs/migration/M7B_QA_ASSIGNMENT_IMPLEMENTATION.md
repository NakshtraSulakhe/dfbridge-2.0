# M7B QA Assignment & Request Implementation

**Date:** 2026-12-22  
**Backend:** `QaService.{listAssignments,assignQaUser,removeAssignment,listAssignmentRequests,createAssignmentRequest,resolveAssignmentRequest}`  
**Frontend:** `apps/web/src/app/qa/assignments/page.tsx`

- Preserves `qa_campaign_assignments` (`0` baseline rows) and `qa_assignment_requests` (`1` baseline row).
- Prevents duplicate assignments, invalid campaign/user references, and unauthorized modifications (`admin`, `qa_director`, `qa_manager` only).
- Logs assignment and request resolution events to `dbms_audit_logs` (`module_source = 'm7b_qa'`).
