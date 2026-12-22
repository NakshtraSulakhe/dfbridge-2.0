# Milestone 2B — Attendance, Biometric Integration, Shifts & Leave Management

**Status:** `TESTED` (Physical Hikvision LAN hardware verification `BLOCKED` in this workstation environment)

## Summary
- **Central Attendance Engine:** Unified `MANUAL` and `BIOMETRIC` event ingestion (`hr_attendance_events`) feeding `calculateAttendanceSummary()` and syncing `hr_attendance_days` + `hr_attendance_audit_logs` inside MySQL transactions.
- **Hikvision DS-K1T343EFWX Connector (`apps/biometric-connector`):** ISAPI polling service (`/ISAPI/System/deviceInfo`, `/ISAPI/AccessControl/AcsEvent?format=json`) with AES-256-GCM encrypted credentials, duplicate prevention, and unmapped-user flagging.
- **Shifts & Leaves:** Effective-dated employee & team shifts, overnight shift handling, and configurable `hr_leave_policies` replacing the hardcoded `2026-06-01` cutoff.
- **Frontend UI (`apps/web`):** `/hr/attendance`, `/hr/attendance/my-attendance`, `/hr/attendance/corrections`, `/hr/biometric-devices`, `/hr/shifts`, `/hr/leaves`.
