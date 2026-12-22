# M7B QA Pending Queue Implementation

**Date:** 2026-12-22  
**Backend:** `QaService.getPendingQueue`, `GET /api/v1/qa/pending`  
**Frontend:** `apps/web/src/app/qa/audit/page.tsx` (`/qa/pending` redirects to `/qa/audit`)

- **PendingQueue Eligibility:** `qa_status IS NULL OR TRIM(COALESCE(qa_status,'')) = '' OR qa_status IN ('Pending','TBD','In Progress','Reopened','Rectified','Rework Needed')`.
- Supports Campaign, QA Status, Delivery Status, `DatePicker` From/To, Search, allowlisted Sorting (`QA_SORT_MAP`), and Pagination.
