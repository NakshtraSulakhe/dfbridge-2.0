# M7B QA UI Mapping

| Route | Component | Features |
|---|---|---|
| `/qa` | `apps/web/src/app/qa/page.tsx` | 6 `StatCard`s, `DonutBreakdownChart`, Campaign QA Summary, `DatePicker` |
| `/qa/audit` | `apps/web/src/app/qa/audit/page.tsx` | Pending QA queue, `Select` & `DatePicker` filters, Search, Pagination, Review link (`/leads/[id]`) |
| `/qa/pending` | `apps/web/src/app/qa/pending/page.tsx` | Redirects to `/qa/audit` |
| `/qa/assignments` | `apps/web/src/app/qa/assignments/page.tsx` | Campaign-to-QA assignment form, table, and Assignment Request Approve/Reject cards |
