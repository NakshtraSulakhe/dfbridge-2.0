# Milestone 3B — Acceptance Matrix

| Area / Feature | Backend API | Legacy Parity | Automated Tests | Browser QA | Status |
|---|---|---|---|---|---|
| Client Directory (`/clients`) | `GET /api/v1/clients` | Exact (7 cols, search, `tags`, `contacts_count`, `campaigns_total`, `campaigns_live`) | `milestone3b.test.ts` #2 | **PASS** (16/16 checks) | **VERIFIED** |
| Client Create / Edit & Tags | `POST /clients`, `PATCH /clients/:id`, `POST /check-duplicate` | Exact (`client_code` uniqueness, `extractDomain`, `tags`/`client_tags`, duplicates, manager guard) | `milestone3b.test.ts` #1 & #2 | **PASS** | **VERIFIED** |
| Client Detail & Quick Preview | `GET /api/v1/clients/:id` | Exact (`#clientInfoModal` + full profile links) | `milestone3b.test.ts` #2 | **PASS** | **VERIFIED** |
| Client Contacts (`client_contacts`) | `POST/PATCH /clients/:id/contacts` | Exact | `milestone3b.test.ts` #2 | **PASS** | **VERIFIED** |
| Client Portal Users & Campaign Sync | `GET/POST /clients/:id/users`, `PATCH /active`, `GET/PUT /campaigns` | Exact (`client_admin`/`client_sdr`, `syncClientUserCampaignAssignments`) | `milestone3b.test.ts` #1 & #2 | **PASS** | **VERIFIED** |
| Client Ownership (`sales_client_ownership`) | `PUT /clients/:id/ownership`, `GET /ownership-candidates` | Exact (`getSalesOwnerForClient`, `upsertSalesClientOwnership`) | `milestone3b.test.ts` #2 | **PASS** | **VERIFIED** |
| Client Billing Profiles (`client_billing_profiles`) | `GET/PUT /clients/:id/billing` | Exact (`client_sdr` read-only 403 enforced) | `milestone3b.test.ts` #1 & #2 | **PASS** | **VERIFIED** |
| Client Campaigns & Delivered Leads (Read-Only) | `GET /clients/:id/campaigns`, `GET /clients/:id/leads` | Exact (`crmCampaignDisplayName` formatting) | Covered via `getClientById` | **PASS** | **VERIFIED** |
| MySQL Data Integrity (`leads`) | — | 0 net row delta across 5 audited tables | `CLIENT_DATA_INTEGRITY_REPORT.md` | — | **VERIFIED** |
| Deferred Sales CPL Progress (`getSalesRevenueProgress`) | — | Deferred to Campaign Management & Revenue milestones | `BUSINESS_WORKFLOW_MAPPING.md` | — | **PARTIAL** (out of M3B scope) |
