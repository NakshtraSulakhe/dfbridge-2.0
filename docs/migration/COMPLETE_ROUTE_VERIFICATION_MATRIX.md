# Complete Route Verification Matrix — DemandFlow Bridge 2.0

**Allowed Statuses:** `PASS` | `FAIL` | `BLOCKED` | `NOT TESTED`  
**Authenticated Account:** Non-production `qa_ui_tester_local` (`manager_director`)

| Route | Light | Dark | 320px | 375px | 768px | 1024px | 1440px | 1920px |
|---|---|---|---|---|---|---|---|---|
| `/` | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| `/login` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/design-system/theme-studio` | PASS | PASS | PASS | PASS | PASS | NOT TESTED | PASS | NOT TESTED |
| `/dashboard` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/[...slug]` | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| `/hr` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/employees` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/hr/employees/[id]` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/departments` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/designations` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/job-functions` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/teams` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/organization` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/hr/attendance` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/hr/attendance/my-attendance` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/attendance/corrections` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/biometric-devices` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/shifts` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/leaves` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/salary` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/loans` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |
| `/hr/payroll` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/hr/payslips` | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | PASS | NOT TESTED |

**Note:** Sales, Clients, Campaigns, Leads, QA, Performance, Revenue, and Admin pages are not yet implemented as standalone routes (scheduled in Milestones M3–M10).
