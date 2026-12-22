# M7B Dashboard Metric Parity

**Date:** 2026-12-22  
**Legacy Source:** `../Demandflowbridge-main/modules/qa/dashboard.php`

| Metric | SQL Source & Condition | Scope |
|---|---|---|
| `totalLeads` | `COUNT(*)` on `leads` | Global (`admin`, `qa_director`, `qa_manager`) or `qa_campaign_assignments` (`qa_agent`) |
| `pendingAudit` | `qa_status IS NULL OR TRIM(COALESCE(qa_status,'')) = '' OR qa_status IN ('Pending','TBD','Reopened','Rectified')` | Same |
| `inProgress` | `qa_status = 'In Progress'` | Same |
| `qualified` | `qa_status = 'Qualified'` | Same |
| `disqualified` | `qa_status = 'Disqualified'` | Same |
| `reworkNeeded` | `qa_status = 'Rework Needed'` | Same |
| `delivered` | `client_delivery_status = 'Delivered'` | Same |
| `campaignBreakdown` | `GROUP BY c.id, c.name` (top 20 by `pending_audit DESC, total_leads DESC`) | Same |
