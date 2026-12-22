# Attendance, Shifts, Biometric & Leaves API Mapping — Milestone 2B

- `GET /api/v1/hrms/attendance/me` (`hr.attendance`, `hr.access`)
- `POST /api/v1/hrms/attendance/punch-in` (`hr.attendance`, `hr.access`)
- `POST /api/v1/hrms/attendance/punch-out` (`hr.attendance`, `hr.access`)
- `GET /api/v1/hrms/attendance/summary` (`hr.attendance_admin`, `hr.access`)
- `GET /api/v1/hrms/attendance` (`hr.attendance_admin`, `hr.access`)
- `GET /api/v1/hrms/attendance/:employeeId` (`hr.attendance`, `hr.attendance_admin`, `hr.access`)
- `GET / POST /api/v1/hrms/attendance/corrections`, `PATCH /api/v1/hrms/attendance/corrections/:id`
- `GET / POST / PATCH /api/v1/hrms/biometric-devices`, `GET /api/v1/hrms/biometric-devices/dashboard`, `POST /api/v1/hrms/biometric-devices/:id/ingest`
- `GET / POST / DELETE /api/v1/hrms/biometric-mappings`
- `GET / POST / PATCH /api/v1/hrms/shifts`, `GET / POST /api/v1/hrms/shift-assignments`, `POST /api/v1/hrms/shift-assignments/team`
- `GET / POST /api/v1/hrms/leaves`, `GET /api/v1/hrms/leaves/balance`, `PATCH /api/v1/hrms/leaves/:id/{approve,reject}`
- `GET / PATCH /api/v1/hrms/leave-policies`, `GET / POST /api/v1/hrms/holidays`
