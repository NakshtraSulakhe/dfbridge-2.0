# Sales Hierarchy Mapping — Legacy PHP to DemandFlow Bridge 2.0

## Legacy Sources
- `includes/functions.php`: `getSalesDirectorUserIds()`, `getSalesManagerForSdr()`, `resolveSalesManagerAssignment()`, `getCurrentSalesSdrIdsForManager()`, `getSalesScopeUserIdsForCurrentUser()`
- `modules/sales/manager-map.php`

## Structural & Scoping Rules

| Role / Concept | Legacy PHP Behavior | New Implementation (`SalesHierarchyService`) | Parity |
|---|---|---|---|
| **Sales Director / Admin** | Full access across all `sales_leads` (`scopeUserIds = null`) | `isDirectorOrAdmin()` returns `null` from `getScopeUserIds()` | Exact |
| **Sales Manager** | Self + active SDRs mapped via `sales_manager_sdr_map` (`MAX(id)` per `sdr_user_id`) | `getCurrentSalesSdrIdsForManager(actor.id)` returns `[actor.id, ...mappedSdrIds]` | Exact |
| **SDR** | Own records only (`owner_user_id = actor.id`) | `getScopeUserIds()` returns `[actor.id]` | Exact |
| **Manager Assignment Validation** | Rejects self-assignment for SDRs; validates manager role in `('sales_manager','sales_director')` | `resolveManagerAssignment()` throws `BadRequestException` on circular/invalid assignment | Exact |
| **Hierarchy Overview** | Reads active `sales_director`, `sales_manager`, `sdr`, `sales_manager_sdr_map`, `teams` | `GET /api/v1/sales/hierarchy` + `/sales/manager-map` UI | Exact |
| **Update Manager <-> SDR Map** | Restricted to `sales_director` / `admin` | `PUT /api/v1/sales/hierarchy/manager-map` guarded by `sales.access` + director/admin check | Exact |
