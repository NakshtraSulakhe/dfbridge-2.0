# M5 Final Permission & Data-Scope Acceptance

**Sources:** `milestone5a.test.ts`, `milestone5bc.test.ts`, `milestone5de.test.ts`

| Role / Actor | Endpoint / Operation | Expected | Verified Result | Status |
|---|---|---|---|---|
| `client_admin` | `GET /api/v1/campaigns` | `403 Forbidden` (must use client portal) | `ForbiddenException` | **VERIFIED** |
| `operations_manager` | `GET /api/v1/campaigns` | Allowed, but `cpl`, `cplCurrency`, `clientName` masked (`null`) | Masked in all returned rows | **VERIFIED** |
| `operations_manager` | `POST /api/v1/campaigns` with `cpl: 45` | Financial fields stripped to `null` | `detail.campaign.cpl === null` | **VERIFIED** |
| `sdr` | `POST /campaigns`, `PATCH /status`, `POST /notes` | `403 Forbidden` | `ForbiddenException` | **VERIFIED** |
| `sdr` | `PUT /api/v1/campaigns/:id/allocation` | `403 Forbidden` | `ForbiddenException` | **VERIFIED** |
| `sdr` | `GET /api/v1/sales/revenue-progress` | Scoped to owned clients (`0` when none) | `allocatedUsd = 0, generatedUsd = 0` | **VERIFIED** |
| `admin` / `sales_director` | `GET /campaigns`, `POST /forms/:id/assign`, `PATCH /status` | Full access + 5-point Live guard enforced | Allowed; Live guard blocks missing table/form | **VERIFIED** |
