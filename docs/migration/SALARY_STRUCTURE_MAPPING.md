# Salary Structure Mapping

**Legacy Table:** `hr_salary_structures` (56 existing rows preserved untouched)  
**Legacy Fallback Table:** `hr_salary_settings` (0 rows currently)

## 1. Structure Types & Component Percentages

| Structure Type | Basic % of Monthly Salary | HRA % of Basic | Conveyance | Medical | Special Allowance | PF | PT |
|---|---|---|---|---|---|---|---|
| `Standard` | `44%` | `50%` | `1600` | `1250` | Remainder (`total - (basic + hra + 1600 + 1250)`) | `12%` of Basic | `200` |
| `High Take-Home` | `36%` | `40%` | `1600` | `1250` | Remainder | `12%` of Basic | `200` |
| `Compliance Heavy` | `50%` | `50%` | `1600` | `1250` | Remainder | `12%` of Basic | `200` |

### Low-Salary Fallback Rule (`special < 0`)
When `totalSalary - (basic + hra + 1600 + 1250) < 0`:
- `specialAllowance = 0`
- `conveyance = 0`
- `medical = 0`
- `hra = round(min(hra, max(0, totalSalary - basic)), 2)`

## 2. Monthly TDS Estimate (`computeMonthlyTdsEstimate`)

1. `annual = monthlySalary * 12`
2. `taxable = max(0, annual - 50000 - pfMonthly * 12 - ptMonthly * 12)`
3. Progressive slabs:
   - `0 – 300,000`: `0%`
   - `300,001 – 600,000`: `5%`
   - `600,001 – 900,000`: `10%`
   - `900,001 – 1,200,000`: `15%`
   - `1,200,001 – 1,500,000`: `20%`
   - `1,500,001+`: `30%`
4. `monthlyTds = round((tax * 1.04) / 12, 2)` (4% Health & Education Cess).

## 3. Revision History Preservation
- Assigning or revising an employee's salary **inserts a new row** into `hr_salary_structures` with `effective_date` and `created_by`.
- Historical rows are never overwritten or deleted.
