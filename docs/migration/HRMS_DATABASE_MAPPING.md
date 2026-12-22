# HRMS Database Mapping — Milestone 2A

| Domain Concept | Legacy Table(s) Reused | New 2.0 Table(s) (Non-Destructive) | Notes |
|---|---|---|---|
| **Employee Core Identity** | `users` | `hr_employee_extensions` | `users` preserves IDs, `$2y$` passwords, `employee_id`, `department`, `job_title`, `reporting_manager_id`, `date_of_joining` |
| **Personal & Emergency Details** | `user_personal_details` | — | `personal_email`, `emergency_contact_number`, `date_of_birth` |
| **Employee Documents** | `user_documents` | — | Read in Employee Profile |
| **Departments** | `users.department` (strings) | `hr_departments` | Seeded from distinct `users.department` (12 rows) |
| **Designations** | `users.job_title` (strings) | `hr_designations` | Seeded from distinct `users.job_title` (28 rows) |
| **Job Functions** | — | `hr_job_functions` | Separate from designations (8 functional groups) |
| **Teams & Members** | `teams`, `team_members` | `hr_team_metadata` | Links `teams.id` to `department_id` and `is_active` (6 rows) |
| **Audit History** | — | `hr_employee_audit_logs` | Tracks actor, target, action, previous/new JSON (no passwords/tokens) |
