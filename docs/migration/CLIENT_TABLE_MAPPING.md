# Client Table Mapping — Milestone 3B Phase 0

## 1. Main Client Directory Table (`clients.php` lines 332-389)

| Legacy Column | Label | Data Source | Formatting | Visibility | Parity Target |
|---|---|---|---|---|---|
| Col 1 | Client | `clients.name`, `clients.client_code`, `clients.industry`, `contacts_count` | Name bold; subline `client_code · industry · N contacts` | All authorized (`clients.access`) | Exact |
| Col 2 | Owner | `sales_client_ownership.owner_id` -> `users` (`ou`) | `formatUserNameWithRole(full_name, role, job_title)` or `—` | All authorized | Exact |
| Col 3 | Manager | `sales_client_ownership.manager_id` -> `users` (`mu`) | `formatUserNameWithRole(full_name, role, job_title)` or `—` | All authorized | Exact |
| Col 4 | Campaigns | `COUNT(*) FROM campaign_details d WHERE d.client_id = c.id` | Right-aligned monospace count | All authorized | Exact |
| Col 5 | Live | `COUNT(*) FROM campaign_details d WHERE d.client_id = c.id AND d.status = 'Live'` | Right-aligned monospace count | All authorized | Exact |
| Col 6 | Assigned | `sales_client_ownership.assigned_at`, `abu.full_name` | `d M Y, H:i` + `by <assigned_by_name>` or `—` | All authorized | Exact |
| Col 7 | Action | `c.id` | `Open` (`#clientInfoModal` / detail) + `Edit` (`#clientModal`) | All authorized | Exact |

**Search & Ordering:** `q` searches `client_code`, `name`, `website`, `industry` (`LIKE %q%`); default sort `ORDER BY c.created_at DESC`.

## 2. Client Login Accounts Table (`clients.php` lines 504-567)

| Legacy Column | Label | Data Source | Formatting | Pagination |
|---|---|---|---|---|
| Col 1 | User | `users` (`profile_pic`, `full_name`, `username`, `email`) | Avatar + bold name + `@username · email` | `pageSize = 10`, `user_q` search |
| Col 2 | Job Title | `users.job_title` | Muted text | — |
| Col 3 | Status | `users.is_active` | `Active` / `Inactive` badge | — |
| Col 4 | Actions | `users.id` | Edit Profile, Reset Password, Activate/Deactivate | — |
