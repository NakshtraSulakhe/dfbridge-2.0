# M6E-1 Export Permission Tests

Verified via `apps/api/src/modules/leads/milestone6e1.test.ts` and `@dfbridge/permissions`:

| Check | Role / Actor | Expected | Result |
|---|---|---|---|
| `roleHasPermission(..., 'leads.export')` | `admin`, `operations_manager`, `qa_director` | `true` | PASS |
| `roleHasPermission(..., 'leads.export')` | `agent`, `vendor_admin`, `client_admin` | `false` | PASS |
| `operations_manager` column restriction | `operations_manager` (`991001`) | Only 5 permitted columns (`campaign_name`, `created_at`, `email`, `created_by_user`, `qa_status`); manual restricted columns ignored & zero `Form -` columns | PASS |
| Async export job download IDOR | `otherOpsActor` (`991002`) | `ForbiddenException` (403) | PASS |
