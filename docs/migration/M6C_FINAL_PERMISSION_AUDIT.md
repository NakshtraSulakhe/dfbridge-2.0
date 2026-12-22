# M6C Final Permission & Data Scope Audit

| Role | `POST /leads/duplicates/search` | `GET /leads/duplicates/queue` | `PATCH /leads/duplicates/:id/resolve` | `GET /leads/suppression` | Evidence |
|---|---|---|---|---|---|
| `admin` / `qa_manager` / `operations_manager` | Full campaign/client or `all_data` global search | Full queue access | Allowed (with mandatory `qa_comment` & audit log) | Full access (client-filterable) | `milestone6c.test.ts` + `qa/action.php:22-23` |
| `agent` / `operations_agent` | Scoped to own leads & assigned campaigns; cross-agent email PII masked (`'Protected'`) | Scoped to `agent_id = user.id` | **403 Forbidden** | **403 Forbidden** | `milestone6c.test.ts` |
| `vendor_admin` / `vendor_user` | Scoped strictly to `vendor_id` (`vendor_user` also `agent_id`); `all_data` ignored | Scoped strictly to `vendor_id` (`vendor_user` also `agent_id`) | **403 Forbidden** | **403 Forbidden** | `milestone6c.test.ts` |
| `client_admin` / `client_sdr` | Scoped to `client_id` & `client_delivery_status <> 'Pending'` | Scoped to `client_id` & non-`Pending` | **403 Forbidden** | Scoped strictly to `user.clientId` | `leads-duplicates.service.ts` |
| Unauthenticated / Missing CSRF | **401 Unauthorized** / **403 Forbidden** | **401 Unauthorized** | **401 Unauthorized** / **403 Forbidden** | **401 Unauthorized** | `AuthGuard` + `PermissionsGuard` |
