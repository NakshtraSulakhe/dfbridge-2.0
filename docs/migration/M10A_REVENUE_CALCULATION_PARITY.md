# M10A Revenue Calculation Parity

**Date:** 2026-12-22

- **Campaign CPL Revenue (`getSalesRevenueProgress()` — verified in M5):**
  - `allocated_usd += cpl * total_leads`
  - `generated_usd += cpl * (approved + rejected)`
  - `pending = max(0, allocated - generated)`
  - `cpl_currency` converted from `INR` to `USD` using `fx_rates.usd_inr`.
