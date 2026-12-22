# Leave Policy Mapping — Milestone 2B

- **Legacy Rule (`hrPaidLeaveEligibilityMeta()`):** Employee receives joining-month paid leave credit only if `> 10` working days remain from `date_of_joining` to month-end, subject to hardcoded `2026-06-01` cutoff.
- **2.0 Configurable Policy (`hr_leave_policies`):**
  - `joining_min_working_days` (default `10`)
  - `policy_effective_from` (default `2026-06-01`, editable by Admin/HR without code changes)
  - `monthly_accrual_days` (default `1.00`)
  - `holiday_country_code` (default `'US'`)
- **Attendance Sync:** Approving a leave request atomically updates `hr_attendance_days` to `'Paid Leave'` or `'Unpaid Leave'` (blocked if attendance activity already exists).
