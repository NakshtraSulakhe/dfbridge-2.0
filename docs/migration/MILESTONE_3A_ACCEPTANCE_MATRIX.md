# Milestone 3A — Acceptance Matrix

| Area / Route | Backend API | Legacy Parity | Automated Tests | Browser QA (Light / Dark) | Responsive (`1440px` / `375px`) | Status |
|---|---|---|---|---|---|---|
| Sales Overview (`/sales`) | `GET /api/v1/sales/dashboard` | Exact | `milestone3a.test.ts` | PASS / PASS | PASS / PASS | **VERIFIED** |
| Sales Prospects (`/sales/prospects`) | `GET /api/v1/sales/prospects`, `POST /check-duplicate` | Exact (`perPage=25`, 10 cols, 4 filters) | `milestone3a.test.ts` | PASS / PASS | PASS / PASS (`320px`, `375px`, `430px`, `1440px`) | **VERIFIED** |
| New Prospect (`/sales/prospects/new`) | `POST /api/v1/sales/prospects` | Exact (18 fields, 3 tabs, 5 presets) | `milestone3a.test.ts` | PASS / PASS | PASS / PASS | **VERIFIED** |
| Prospect Detail (`/sales/prospects/[id]`) | `GET/PATCH /prospects/:id`, `POST /activities`, `POST /convert` | Exact (`convertSalesLeadToClient`) | `milestone3a.test.ts` | PASS / PASS | PASS / PASS | **VERIFIED** |
| Manager <-> SDR Map (`/sales/manager-map`) | `GET /sales/hierarchy`, `PUT /hierarchy/manager-map` | Exact | `milestone3a.test.ts` | PASS / PASS | PASS / PASS | **VERIFIED** |
| Sales Targets (`/sales/targets`) | `GET/POST /api/v1/sales/targets` | Core targets **VERIFIED**; `getSalesRevenueProgress()` **PARTIAL** | Covered via API & UI | PASS / PASS | PASS / PASS | **PARTIAL** (CPL deferred to Campaign/Revenue milestones) |
| Client Accounts (`/sales/accounts`) | `GET /api/v1/sales/accounts` | Exact (`sales_client_ownership`) | Covered via API & UI | PASS / PASS | PASS / PASS | **VERIFIED** |
