# M9A Payroll and Commission Dependency

**Date:** 2026-12-22

- Daily agent incentives (`daily_incentive_payouts`) are separate from Sales Commissions (M3/M10) and HRMS Payroll (M2C).
- M2C Payroll (`hr_payslips`) consumes finalized bonuses/deductions; M9B must preserve historical `daily_incentive_payouts` (`36` rows) without altering M2C payroll calculations.
