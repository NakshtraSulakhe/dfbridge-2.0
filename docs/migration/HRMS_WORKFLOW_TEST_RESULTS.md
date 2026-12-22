# HRMS Workflow Test Results

**Execution Date:** 2026-12-18  
**Target API:** `http://localhost:4000/api/v1` (live MySQL `leads`, `14ms` health latency)

| # | Workflow Check | Result | Observed Evidence |
|---:|---|---|---|
| 1.1 | Unauthenticated `GET /hrms/employees` | **PASS** | Rejected with `401 Unauthorized` |
| 1.2 | Login (`POST /auth/login` as `qa_ui_tester_local`) | **PASS** | `200/201` with `df_access_token`, `df_refresh_token`, `df_csrf_token` |
| 1.3 | Current user (`GET /auth/me`) | **PASS** | `200 OK`, `id=1000000`, `manager_director` |
| 1.4 | CSRF protection (`POST` without `X-CSRF-Token`) | **PASS** | Rejected with `403 CSRF_INVALID` |
| 1.5 | Token refresh (`POST /auth/refresh`) | **PASS** | `200/201` refreshed session tokens |
| 2.1 | Employee list, search (`Hanmant`) & active filter | **PASS** | `total=61`, `searchHits=1` |
| 2.2 | Employee profile & audit (`GET /hrms/employees/17`) | **PASS** | `200 OK` (`Tushar Phalak`) |
| 2.3 | Controlled employee create, edit, deactivate & cleanup | **PASS** | Created, edited, deactivated, `audits=3`, cleaned up |
| 3.1 | Departments, Designations, Job Functions, Teams, Org Tree | **PASS** | `depts=12`, `desigs=28`, `jf=8`, `teams=6` |
| 3.2 | Circular reporting validation (self-manager) | **PASS** | Rejected with `400` (`CIRCULAR_REPORTING`) |
| 4.1 | Manual Punch In -> Duplicate Block -> Punch Out -> Correction -> Cleanup | **PASS** | `PunchIn -> DupBlocked(409) -> PunchOut -> Correction -> CleanedUp` |
| 5.1 | Biometric devices & dashboard (`password` non-exposure) | **PASS** | `devices=1`, encrypted credentials never returned |
| 6.1 | Shifts, Leave Policies, Holidays & Balance | **PASS** | `shifts=3`, `holidays=50` |
| 7.1 | Salary Preview (`50000`, `Standard`), Loans, Payroll Periods, Payslip PDF | **PASS** | `basic=22000`, `hra=11000`, `pf=2640`, `salaryRows=61`, `%PDF-1.4` (`2026-11`) |
| 8.1 | Logout (`POST /auth/logout`) + `/auth/me` after logout | **PASS** | `200/201` logout, subsequent `/auth/me` -> `401` |
