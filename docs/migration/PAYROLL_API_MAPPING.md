# Payroll API Mapping

**Base Prefix:** `/api/v1`  
**Guards:** `AuthGuard` + `PermissionsGuard` (global RBAC)

## 1. Salary Endpoints (`SalaryController`)

| Method | Route | Permission | Description |
|---|---|---|---|
| `GET` | `/hrms/salary/employees` | `hr.salary` | List active employees with their latest effective-dated salary structure |
| `POST` | `/hrms/salary/preview` | `hr.salary` | Preview `computeSalaryStructure()` + `computeMonthlyTdsEstimate()` breakdown |
| `GET` | `/hrms/salary/employees/:id` | `hr.salary` | Get employee's current salary structure |
| `GET` | `/hrms/salary/employees/:id/history` | `hr.salary` | Get full effective-dated salary revision history |
| `POST` | `/hrms/salary/employees/:id` | `hr.salary` | Assign or revise salary structure (inserts new effective-dated row) |

## 2. Loans & Bonuses Endpoints (`LoansController`)

| Method | Route | Permission | Description |
|---|---|---|---|
| `GET` | `/hrms/loans` | `hr.loans` | List employee loans with `hr_loan_metadata` approval/installment status |
| `POST` | `/hrms/loans` | `hr.loans` | Create new loan with principal, EMI, and installments |
| `PATCH` | `/hrms/loans/:id/approve` | `hr.loans` | Approve or reject a pending loan |
| `POST` | `/hrms/loans/:id/settle` | `hr.loans` | Early/full loan settlement |
| `GET` | `/hrms/loans/:id/repayments` | `hr.loans` | View `hr_loan_deductions` repayment ledger |
| `GET` | `/hrms/bonuses` | `hr.payroll` | List bonuses (filterable by `year`, `month`, `userId`) |
| `POST` | `/hrms/bonuses` | `hr.payroll` | Add a monthly bonus for an employee |

## 3. Payroll & Payslips Endpoints (`PayrollController`)

| Method | Route | Permission | Description |
|---|---|---|---|
| `GET` | `/hrms/payroll/periods` | `hr.payroll` | List monthly payroll runs |
| `POST` | `/hrms/payroll/calculate` | `hr.payroll` | Calculate/recalculate a monthly payroll run (`CALCULATED`) |
| `GET` | `/hrms/payroll/:id` | `hr.payroll` | Get payroll run header + employee items |
| `GET` | `/hrms/payroll/:id/preview` | `hr.payroll` | Preview payroll run details + exception summary |
| `POST` | `/hrms/payroll/:id/submit` | `hr.payroll` | Transition run `CALCULATED` → `UNDER_REVIEW` |
| `POST` | `/hrms/payroll/:id/approve` | `hr.payroll` | Transition run `UNDER_REVIEW` → `APPROVED` |
| `POST` | `/hrms/payroll/:id/finalize` | `hr.payroll` | Finalize run: post loan deductions, upsert `hr_payslips`, lock `hr_payroll_month_locks` |
| `GET` | `/hrms/payroll/employees/:id/payslips` | Authenticated (Self or `hr.payroll`) | List payslips for employee (`403` for other employees if not HR/Admin) |
| `GET` | `/hrms/payroll/employees/:id/payslips/:year/:month/pdf` | Authenticated (Self or `hr.payroll`) | Download `%PDF-1.4` payslip document |
