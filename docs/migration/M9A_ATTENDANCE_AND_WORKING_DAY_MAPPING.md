# M9A Attendance and Working Day Mapping

**Date:** 2026-12-22  
**Source:** `../Demandflowbridge-main/api/v1/incentives/lib/incentive-calculator.php:60-75`

- Queries `hr_attendance_days` (`user_id`, `work_date`, `status`).
- `isPresent = true` when `strtolower(status)` is in `['full day', 'present', 'half day', 'in progress']`.
- Missing attendance records default to `'Not Recorded'` (`isPresent = false`).
