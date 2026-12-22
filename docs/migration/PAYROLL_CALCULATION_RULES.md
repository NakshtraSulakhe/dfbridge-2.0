# Payroll Calculation Rules

**Implementation:** `apps/api/src/modules/hrms/payroll/payroll.calculator.ts` (`computePayrollForUserMonth`)

## 1. Attendance & Proration (`attendanceFactor`)

- **Paid Days:** `paidDays = presentDays + paidLeaveDays + 0.5 * halfDays`
- **Standard Month (`joinDate` not in `YYYY-MM`):**
  - `salaryWorkingDays = workingDays > 0 ? workingDays : fullMonthWorkingDays`
  - `salaryPayableDays = paidDays`
  - `salaryProrationRule = 'standard_paid_days'`
- **New Joiner Month (`joinDate` in `YYYY-MM`):**
  - `salaryWorkingDays = fullMonthWorkingDays`
  - `salaryPayableDays = presentDays + 0.5 * halfDays` (paid leave excluded in joining month)
  - `salaryProrationRule = 'new_joiner_present_days'`
- **Attendance Factor:**
  - `attendanceFactor = salaryWorkingDays > 0 ? salaryPayableDays / salaryWorkingDays : 0` (rounded to 4 decimals in snapshot metadata).

## 2. Earnings & Deductions

- **Prorated Salary Components:** `basic`, `hra`, `conveyance`, `medical`, `specialAllowance`, `otherAllowance`, and `totalSalary` are each multiplied by `attendanceFactor`.
- **Gross Salary:** `salaryProrated + incentives + bonus`
  - `incentives`: Approved daily/monthly incentives (`daily_incentive_payouts` / FunnelTrack360).
  - `bonus`: Sum of `hr_bonuses.amount` for `(user_id, year, month)`.
- **Statutory & Loan Deductions:**
  - `pf = round(s.pf * attendanceFactor, 2)`
  - `tds = round(s.tds * attendanceFactor, 2)`
  - `professional_tax = paidDays > 0 ? s.professionalTax : 0` (flat PT, not prorated)
  - `loan_emi`: Sum of active `hr_loans` `LEAST(monthly_emi, remaining_amount)` not yet deducted for `(year, month)`.
- **NCNS Penalty (2× Daily Salary):**
  - `dailySalaryRate = salaryWorkingDays > 0 ? monthlySalary / salaryWorkingDays : 0`
  - `ncnsPenaltyDays = ncnsDays * 2`
  - `ncnsPenaltyAmount = ncnsPenaltyDays * dailySalaryRate`
- **Net Payable Salary:**
  - `totalDeductions = pf + professional_tax + tds + otherDeductions + loan_emi + ncnsPenaltyAmount`
  - `netSalary = gross - totalDeductions`

## 3. Approval & Immutability

- Workflow states: `CALCULATED` → `UNDER_REVIEW` → `APPROVED` → `FINALIZED`.
- `FINALIZED` runs lock `hr_payroll_month_locks` (`locked = 1`), record `hr_loan_deductions`, decrement `hr_loans.remaining_amount`, upsert `hr_payslips`, and log `payroll.finalized` in `hr_payroll_audit_logs`.
- Recalculating a `FINALIZED` or locked month is rejected (`409 Conflict`).
