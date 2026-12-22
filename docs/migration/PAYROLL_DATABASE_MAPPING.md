# Payroll Database Mapping

**Database Engine:** MySQL (`leads`) via `mysql2/promise` (`@dfbridge/database`)  
**ORM Used:** None  
**Migration:** `database/migrations/003_hrms_payroll_workflow.sql` (tracked in `schema_migrations_v2`)

## 1. Legacy Tables Reused Untouched

| Table | Purpose | Existing Rows (Audited) | Access Pattern in 2.0 |
|---|---|---|---|
| `hr_salary_structures` | Effective-dated employee salary structures | 56 | Read latest by `effective_date <= month_end`; insert new rows on revision |
| `hr_salary_settings` | Legacy fallback salary settings | 0 | Read fallback if `hr_salary_structures` has no row |
| `hr_bonuses` | Monthly employee bonuses | 0 | Read sum for `(user_id, year, month)`; insert new bonuses |
| `hr_loans` | Employee loans & remaining principal | 0 | Read active `monthly_emi`; decrement `remaining_amount` on finalization/settlement |
| `hr_loan_deductions` | Monthly EMI deduction ledger | 0 | Prevents duplicate EMI deductions per `(loan_id, year, month)` |
| `hr_payslips` | Employee payslip JSON snapshots | 313 | Read by employee/HR; upsert on payroll finalization |
| `hr_payroll_month_locks` | Monthly payroll lock flag (`locked = 1`) | 2 | Checked before calculation; locked on `FINALIZED` |
| `daily_incentive_payouts` | Approved daily incentives | — | Read sum for employee/month into payroll `incentives` |

## 2. Additive Workflow Tables (`003_hrms_payroll_workflow.sql`)

| Table | Purpose |
|---|---|
| `hr_payroll_runs` | Monthly payroll run header (`year`, `month` `UNIQUE`, `status`, totals, `submitted_by`, `approved_by`, `finalized_by`) |
| `hr_payroll_run_items` | Per-employee calculation snapshot (`calculation_json`), `exceptions_json`, `gross_salary`, `total_deductions`, `net_salary` |
| `hr_payroll_audit_logs` | Immutable audit trail (`payroll.calculated`, `payroll.submitted`, `payroll.approved`, `payroll.finalized`, `loan.*`, `bonus.*`) |
| `hr_loan_metadata` | Extended loan workflow metadata (`approval_status`, `installments`, `approved_by`, `settled_at`, `settlement_notes`) |
