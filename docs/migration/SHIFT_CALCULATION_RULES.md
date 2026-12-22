# Shift Calculation Rules — Milestone 2B

1. **Resolution Precedence (`getUserShiftForDate`):**
   1. Latest `hr_user_shift_assignments` where `effective_date <= work_date`
   2. Latest `hr_team_shift_assignments` via `team_members` where `effective_date <= work_date`
   3. Default `General` (or first active) shift in `hr_shifts`
2. **Overnight Shifts:** When `end_time <= start_time` (e.g., `Night - US` `18:30:00` → `03:30:00`), punches occurring before `end_time` belong to the previous calendar day (`resolveWorkDateForPunch()`).
3. **Grace, Late & Early Departure:** `lateMinutes` counts minutes past `shiftStart + graceMinutes` (capped 0..120). `earlyDepartureMinutes` triggers when `lastOut` precedes `shiftEnd` by `>= earlyDepartureThresholdMinutes` (default 15).
