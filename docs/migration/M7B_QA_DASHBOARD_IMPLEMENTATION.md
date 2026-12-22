# M7B QA Dashboard Implementation

**Date:** 2026-12-22  
**Backend:** `apps/api/src/modules/qa/qa.service.ts` (`QaService.getDashboard`), `apps/api/src/modules/qa/qa.controller.ts` (`GET /api/v1/qa/dashboard`)  
**Frontend:** `apps/web/src/app/qa/page.tsx`

- Computes role- and campaign-scoped KPIs (`totalLeads`, `pendingAudit`, `inProgress`, `qualified`, `disqualified`, `reworkNeeded`, `delivered`) and `campaignBreakdown` in two SQL aggregations (zero N+1 queries).
- Preserves legacy `getQaVisibleCampaignIdsForUser()` semantics: `admin`, `qa_director`, `qa_manager` see all campaigns; `qa_agent` / `qa` see only campaigns assigned in `qa_campaign_assignments`.
