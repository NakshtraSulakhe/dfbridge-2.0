# Milestone 2C — HRMS Salary Setup, Bonuses, Loans, Payroll & Payslips Implementation

**Status:** `TESTED` (API, Calculator, MySQL Read-Only Compatibility & Next.js UI Built and Verified)  
**Date:** 2026-12-18  
**Migration:** `database/migrations/003_hrms_payroll_workflow.sql` (`schema_migrations_v2`)

---

## 1. Scope Implemented

### Backend (`apps/api/src/modules/hrms/`)
- **Salary Module (`salary/`)**:
  - `salary.calculator.ts`: Exact port of `normalizeSalaryStructureType()`, `computeMonthlyTdsEstimate()`, and `computeSalaryStructure()` from `includes/functions.php`.
  - `salary.service.ts`: Lists active employees with latest effective-dated salary structure, retrieves salary details and revision history, and assigns/revises salary by inserting new effective-dated rows into `hr_salary_structures` inside a transaction without overwriting historical rows.
  - `salary.controller.ts`: Protected `/api/v1/hrms/salary/*` endpoints (`hr.salary` permission).
- **Loans & Bonuses Module (`loans/`)**:
  - `loans.service.ts`: Loan listing, creation with `hr_loan_metadata` principal/installment tracking, manager/HR approval, full settlement, repayment ledger (`hr_loan_deductions`), bonus listing, and bonus creation (`hr_bonuses`).
  - `loans.controller.ts`: Protected `/api/v1/hrms/loans*` and `/api/v1/hrms/bonuses*` endpoints (`hr.loans` / `hr.payroll`).
- **Payroll & Payslips Module (`payroll/`)**:
  - `payroll.calculator.ts`: Exact port of `computePayrollForUserMonth()` preserving standard vs. new-joiner `attendanceFactor` proration, flat PT, PF/TDS proration, 2× NCNS daily salary penalty, bonuses, FunnelTrack360/daily incentives, and loan EMI deductions.
  - `payroll.service.ts`: Monthly payroll run workflow (`DRAFT` / `CALCULATED` → `UNDER_REVIEW` → `APPROVED` → `FINALIZED`), duplicate run prevention (`UNIQUE KEY (year, month)`), legacy lock check (`hr_payroll_month_locks`), transactional finalization (recording `hr_loan_deductions`, updating `hr_loans.remaining_amount`, upserting `hr_payslips`, locking `hr_payroll_month_locks`, and writing `hr_payroll_audit_logs`), RBAC-protected payslip listing, and `%PDF-1.4` payslip download.
  - `payroll.controller.ts`: Protected `/api/v1/hrms/payroll/*` endpoints (`hr.payroll` for runs; self-access + `hr.payroll` for employee payslips).

### Frontend (`apps/web/src/app/hr/`)
- `/hr/salary`: Employee salary directory, live salary structure preview calculator (`Standard`, `High Take-Home`, `Compliance Heavy`), salary assignment/revision modal, and effective-dated revision history drawer.
- `/hr/loans`: Bonus & Loan management with loan creation, approval, early settlement, repayment history view, and monthly bonus entry.
- `/hr/payroll`: Monthly payroll calculation, exception summary, employee-by-employee breakdown table, workflow actions (`Submit`, `Approve`, `Finalize`), and status tracking.
- `/hr/payslips`: Self-service (and HR-accessible) payslip archive with detailed earnings/deductions modal and one-click PDF download.

### Navigation (`packages/permissions/src/navigation.ts`)
- Enabled `Salary Setup` (`/hr/salary`), `Bonus & Loans` (`/hr/loans`), `Payroll` (`/hr/payroll`), and `Payslips` (`/hr/payslips`).
