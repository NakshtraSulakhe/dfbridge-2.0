# HRMS Permission Mapping — Milestone 2A

- **Viewing Employees, Departments, Designations, Job Functions, Teams, Org Tree:** Requires `hr.access` or `users.internal.manage`. External `client_*` and `vendor_*` roles are strictly blocked from `hr.*`.
- **Self-Profile Viewing (`GET /api/v1/hrms/employees/:id`):** Allowed for `users.profile` only when `actor.id === id`; viewing other employees requires `hr.access`, `users.internal.manage`, or `admin`.
- **Creating/Editing/Deactivating Employees & Managing Org Structure:** Requires `users.internal.manage` or `admin.settings`.
- **Assigning Administrative Roles (`admin`, `director`, `manager_director`):** Restricted strictly to `admin` role in `EmployeesService.assertCanAssignRole()`.
- **Self-Deactivation:** Explicitly blocked (`400 SELF_DEACTIVATION_FORBIDDEN`).
