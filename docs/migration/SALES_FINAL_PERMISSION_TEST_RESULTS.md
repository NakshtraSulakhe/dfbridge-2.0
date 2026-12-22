# Sales Final Permission & Record-Level Security Test Results

**Source:** `apps/api/src/modules/sales/milestone3a.test.ts`, `SalesHierarchyService`, `ProspectsService`, `ConversionService`, `SalesTargetsService`

| Check | Actor / Role | Target / Action | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| Global scope resolution | `sales_director` / `admin` | `getScopeUserIds()` | `null` (all records) | `null` | **VERIFIED** |
| SDR scope resolution | `sdr` | `getScopeUserIds()` | `[actor.id]` only | `[999998]` | **VERIFIED** |
| Cross-owner prospect detail | `sdr` | `getProspectById()` on director's prospect | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Cross-owner prospect update | `sdr` | `updateProspect()` on director's prospect | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Cross-owner activity log | `sdr` | `addActivity()` on director's prospect | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Cross-owner prospect delete | `sdr` | `deleteProspect()` on director's prospect | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| SDR client conversion | `sdr` | `convertToClient()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Manager-SDR map update | `sdr` | `updateManagerSdrMap()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Monthly targets save | `sdr` | `saveTargetsForMonth()` | `ForbiddenException` (403) | `ForbiddenException` thrown | **VERIFIED** |
| Guard enforcement | Unauthenticated / missing perm | `JwtAuthGuard` & `PermissionsGuard` | 401 / 403 | `AuthGuard & PermissionsGuard` suite PASS (`2/2`) | **VERIFIED** |
