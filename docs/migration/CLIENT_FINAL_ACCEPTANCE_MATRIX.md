# Milestone 3B — Final Acceptance Matrix

| Domain / Requirement | Evidence | Status | Notes |
|---|---|---|---|
| Client Confidentiality & Authorization | `CLIENT_CONFIDENTIALITY_AUDIT.md`, `milestone3b.test.ts` #1 | **VERIFIED** | `check-duplicate` locked to `assertCanManageInternalClients`; `operations_*`, `sdr`, `qa_*` blocked (`403`); `client_admin`/`client_sdr` scoped to `actor.clientId` |
| Client Directory (`/clients`, 7 cols) | `CLIENT_FINAL_LEGACY_PARITY_AUDIT.md`, Browser QA | **VERIFIED** | All 7 columns, search, loading/empty/error states |
| Client Form & Quick Preview (`#clientModal`, `#clientInfoModal`) | `CLIENT_FINAL_LEGACY_PARITY_AUDIT.md`, Browser QA | **VERIFIED** | All fields, `tags`/`client_tags`, `extractDomain()`, duplicate check |
| Client Contacts (`client_contacts`) | `milestone3b.test.ts` #2, Browser QA | **VERIFIED** | Create & update verified against MySQL `leads` |
| Client Portal Users & Campaign Sync | `milestone3b.test.ts` #1 & #2, Browser QA | **VERIFIED** | `client_admin`/`client_sdr`, active toggle, `syncClientUserCampaignAssignments` |
| Sales Client Ownership (`sales_client_ownership`) | `milestone3b.test.ts` #2, Browser QA | **VERIFIED** | `getSalesOwnerForClient()` / `upsertSalesClientOwnership()` |
| Billing Profiles (`client_billing_profiles`) | `milestone3b.test.ts` #1 & #2, Browser QA | **VERIFIED** | All 11 fields, `client_sdr` read-only `403` enforced |
| Client Campaigns & Delivered Leads (Read-Only) | `ClientsService`, Browser QA | **VERIFIED** | `crmCampaignDisplayName()` formatting |
| MySQL Data Integrity (`leads`) | `CLIENT_DATA_INTEGRITY_REPORT.md` | **VERIFIED** | `0` net row delta (`clients: 24`, `client_contacts: 22`, `client_billing_profiles: 0`, `client_sdr_map: 0`, `sales_client_ownership: 27`) |
| Builds & Automated Tests | `nest build`, `pnpm -r test`, `tsc --noEmit`, `next build` | **VERIFIED** | `32/32` API tests + all workspace suites pass; `0` build errors |
| Live Browser QA (8 Theme/Viewport combos × 2 routes) | `CLIENT_FINAL_BROWSER_QA_REPORT.md` | **VERIFIED** | 16/16 PASS, `0` console errors, `0` API 4xx/5xx |
