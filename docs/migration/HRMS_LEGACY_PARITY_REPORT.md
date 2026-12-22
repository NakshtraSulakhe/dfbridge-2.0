# HRMS Legacy Parity Report — PHP vs DemandFlow Bridge 2.0

**Reference Source:** `Demandflowbridge-main/includes/functions.php`

| Domain | Legacy PHP Rule | 2.0 Implementation | Parity Status |
|---|---|---|---|
| **Authentication** | `$2y$` bcrypt hashes, `user_sessions` validation, 900s idle timeout, 15s duplicate POST guard, `user_ip_access` | `AuthService` (`$2y$` -> `$2b$`), `user_sessions`, `DuplicatePostInterceptor`, `ip-policy.util.ts` | **PASS** (`4/4` compat tests + live E2E) |
| **RBAC** | 19 canonical roles, 4 aliases, 67/68 keys, 87+ route matchers, external `hr.*` block | `@dfbridge/permissions` + `PermissionsGuard` | **PASS** (`6/6` tests + `2/2` guard tests) |
| **Attendance & Shifts** | `ensureAttendanceDay()`, `getUserShiftForDate()`, overnight shift resolution, break/late/OT rules | `attendance.calculator.ts` (`calculateAttendanceSummary`, `resolveWorkDateForPunch`) | **PASS** (`6/6` M2B tests + live Punch E2E) |
| **Leaves** | `hrPaidLeaveEligibilityMeta()` (`> 10` working days remaining; externalized `2026-06-01` cutoff to policy) | `computePaidLeaveEligibility()` + `hr_leave_policies` | **PASS** (policy-configurable parity) |
| **Salary & TDS** | `computeSalaryStructure()` (`Standard` 44%/50%, `High Take-Home` 36%/40%, `Compliance Heavy` 50%/50%, low-salary fallback), `computeMonthlyTdsEstimate()` (slabs + 50k std + 4% cess) | `salary.calculator.ts` | **PASS** (`2/2` M2C tests + live `POST /hrms/salary/preview`) |
| **Payroll & NCNS** | `computePayrollForUserMonth()` (`attendanceFactor` standard vs new-joiner, flat PT, `2×` daily salary NCNS penalty) | `payroll.calculator.ts` | **PASS** (`milestone2c.test.ts` exact math match) |
| **Biometric Hardware** | Hikvision `DS-K1T343EFWX` ISAPI event sync | `apps/biometric-connector` (`hikvision.parser.ts`) | **BLOCKED** (hardware LAN unreachable; parser tested `2/2`) |
