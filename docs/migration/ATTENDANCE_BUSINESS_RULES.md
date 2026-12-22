# Attendance Business Rules — DemandFlow Bridge 2.0

Preserved from `includes/functions.php` (`punchIn`, `punchOut`, `recomputeAttendanceDay`, `hrBaseTz`, `hrDisplayTz`):

1. **Server-Side Timestamps Only:** Browser-submitted timestamps are never trusted for manual punches.
2. **Duplicate & Sequence Guards:** Duplicate `punch-in` while an open session exists returns `409 ALREADY_PUNCHED_IN`; `punch-out` without an open session returns `400 NO_OPEN_ATTENDANCE`.
3. **Working-Hour Thresholds (Net = Gross − Break):**
   - `< 240` minutes (4h) → `Absent`
   - `240–464` minutes → `Half Day`
   - `>= 465` minutes (7h 45m) → `Full Day`
   - Open (`IN` without `OUT`) → `In Progress` (`missingPunch = true`)
4. **Preserved Leave/NCNS Statuses:** `Paid Leave`, `Unpaid Leave`, `NCNS` are preserved on `hr_attendance_days`.
5. **Timezone:** Database stores UTC; business attendance-day calculations use `Asia/Kolkata` (`hrDisplayTz()`).
