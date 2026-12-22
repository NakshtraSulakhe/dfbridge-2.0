# HRMS API Mapping — Milestone 2A

All endpoints mounted under `/api/v1/hrms` and protected by `AuthGuard` + `PermissionsGuard`.

| Method & Path | Legacy PHP Equivalent | Required Permission(s) |
|---|---|---|
| `GET /api/v1/hrms/employees` | `modules/users/manage-users.php` | `hr.access`, `users.internal.manage` |
| `GET /api/v1/hrms/employees/export/csv` | `manage-users.php` (export) | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/employees/:id` | `modules/users/profile.php` | `hr.access`, `users.internal.manage`, `users.profile` |
| `POST /api/v1/hrms/employees` | `manage-users.php` (create) | `users.internal.manage`, `admin.settings` |
| `PATCH /api/v1/hrms/employees/:id` | `manage-users.php` (edit) | `users.internal.manage`, `admin.settings` |
| `PATCH /api/v1/hrms/employees/:id/status` | `manage-users.php` (toggle active) | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/departments` | `SELECT DISTINCT department FROM users` | `hr.access`, `users.internal.manage` |
| `POST /api/v1/hrms/departments`, `PATCH /api/v1/hrms/departments/:id` | New structured org CRUD | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/designations` | `SELECT DISTINCT job_title FROM users` | `hr.access`, `users.internal.manage` |
| `POST /api/v1/hrms/designations`, `PATCH /api/v1/hrms/designations/:id` | New structured org CRUD | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/job-functions` | New structured job functions | `hr.access`, `users.internal.manage` |
| `GET /api/v1/hrms/teams` | `modules/admin/team-management.php` | `hr.access`, `users.internal.manage` |
| `POST /api/v1/hrms/teams`, `PATCH /api/v1/hrms/teams/:id` | `team-management.php` | `users.internal.manage`, `admin.settings` |
| `POST /api/v1/hrms/teams/:id/members`, `DELETE .../members/:userId` | `team-management.php` | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/employees/:id/reporting` | `users.reporting_manager_id` | `hr.access`, `users.internal.manage` |
| `PATCH /api/v1/hrms/employees/:id/reporting` | `manage-users.php` | `users.internal.manage`, `admin.settings` |
| `GET /api/v1/hrms/organization/tree` | — | `hr.access`, `users.internal.manage` |
