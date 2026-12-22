# Campaign Permission Test Results — Milestone 5

**Sources:** `milestone5a.test.ts`, `milestone5bc.test.ts`, `milestone5de.test.ts`

| Check | Actor | Target / Action | Expected | Actual | Status |
|---|---|---|---|---|---|
| External portal block | `client_admin` | `CampaignsService.listCampaigns()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Financial CPL & clientName masking | `operations_manager` | `listCampaigns()` | `cpl === null`, `cplCurrency === null`, `clientName === null` | All masked | **VERIFIED** |
| Financial CPL create strip | `operations_manager` | `createCampaign({ cpl: 45 })` | Stored `cpl` is `null` | `detail.campaign.cpl === null` | **VERIFIED** |
| Live-without-form block | `admin` | `createCampaign({ status: 'Live' })` & `setCampaignStatus(..., 'Live')` | `BadRequestException` (400) | Blocked until form assigned | **VERIFIED** |
| Allocation RBAC | `sdr` | `saveAllocation()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Unsafe SQL identifier rejection | `admin` | `assertSafeIdentifier('leads_x; DROP TABLE users')` | `BadRequestException` (400) | Rejected | **VERIFIED** |
