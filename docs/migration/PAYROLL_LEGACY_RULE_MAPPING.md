# Payroll Legacy Rule Mapping

**Source Reference:** `Demandflowbridge-main/includes/functions.php` (lines 3047–3575), `modules/hr/payroll.php`, `modules/hr/payslip-pdf.php`.

| Legacy PHP Function | Lines | New TypeScript Implementation | Preserved Behavior |
|---|---|---|---|
| `normalizeSalaryStructureType()` | 3067–3082 | `salary.calculator.ts -> normalizeSalaryStructureType()` | Maps aliases (`Standard (Balanced)`, `High Take Home`, `Compliance-Heavy`) to canonical `Standard`, `High Take-Home`, `Compliance Heavy`. |
| `computeMonthlyTdsEstimate()` | 3084–3105 | `salary.calculator.ts -> computeMonthlyTdsEstimate()` | Annualized salary minus `50,000` std deduction, `pf*12`, `pt*12`; progressive slabs (`0%`, `5%`, `10%`, `15%`, `20%`, `30%`) + `4%` cess / 12. |
| `computeSalaryStructure()` | 3107–3150 | `salary.calculator.ts -> computeSalaryStructure()` | Computes Basic, HRA, fixed Conveyance (`1600`), Medical (`1250`), Special Allowance, `12%` PF, `200` PT, and low-salary fallback when `special < 0`. |
| `getSalaryStructureForMonth()` | 3152–3190 | `payroll.service.ts` / `salary.service.ts` | Queries latest effective-dated row in `hr_salary_structures` for `effective_date <= month_end` (`ORDER BY effective_date DESC, id DESC LIMIT 1`). |
| `getBonusesForMonth()` | 3192–3210 | `payroll.service.ts` (`hr_bonuses`) | Sums `hr_bonuses.amount` for `(user_id, year, month)`. |
| `getActiveLoans()` & `getLoanDeductionForMonth()` | 3212–3245 | `loans.service.ts` & `payroll.service.ts` | Sums active `hr_loans.monthly_emi` capped by `remaining_amount` unless already deducted in `hr_loan_deductions` for `(year, month)`. |
| `finalizeLoanDeductionsForMonth()` | 3247–3280 | `payroll.service.ts -> finalizeRun()` | Inserts `hr_loan_deductions` (`UNIQUE` per loan+month), decrements `hr_loans.remaining_amount`, marks `Settled` when `remaining_amount <= 0`. |
| `hrIsPayrollLocked()` / `hrLockPayrollMonth()` | 3280–3310 | `payroll.service.ts` (`hr_payroll_month_locks`) | Checks `locked = 1` before recalculating/modifying; sets `locked = 1` on `FINALIZED`. |
| `computePayrollForUserMonth()` | 3282–3452 | `payroll.calculator.ts -> computePayrollForUserMonth()` | Standard vs. new-joiner `attendanceFactor`, prorated earnings/PF/TDS, flat PT if `paidDays > 0`, `2x` daily salary NCNS penalty. |
| `upsertPayslip()` / `getPayslip()` | 3454–3575 | `payroll.service.ts` (`hr_payslips`) | Upserts structured JSON `salary_data` into `hr_payslips` (`user`, `period`, `attendance`, `salary_structure`, `earnings`, `deductions`, `net_salary`). |
| `modules/hr/payslip-pdf.php` | 1–90 | `payroll.service.ts -> generatePayslipPdfBuffer()` | Enforces employee self-only vs. HR/Admin access (`403 Forbidden` otherwise) and renders payslip PDF. |
