# Attendance Database Mapping — Milestone 2B

| Legacy Table Reused | New Table (`002_hrms_attendance_biometric_leaves.sql`) | Purpose |
|---|---|---|
| `hr_attendance_days` | `hr_attendance_events` | Immutable `MANUAL`/`BIOMETRIC`/`CORRECTION` events feeding `hr_attendance_days` summary |
| `hr_attendance_states` | — | Break minutes (`Break1`, `Break2`, `Lunch`) |
| `hr_attendance_audit_logs` | `hr_attendance_correction_requests` | Correction requests & approval audit trail |
| `hr_shifts`, `hr_user_shift_assignments` | `hr_shift_metadata`, `hr_team_shift_assignments` | Shift codes, thresholds, weekly offs, team-level assignments |
| `hr_leave_requests`, `holidays` | `hr_leave_policies` | Configurable joining-month eligibility & accrual rules |
| — | `hr_biometric_devices`, `hr_biometric_employee_mappings`, `hr_biometric_raw_events`, `hr_biometric_sync_logs` | Hikvision device registry, mappings, raw event archive, sync history |
