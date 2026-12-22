# M10B Currency and FX Mapping

**Date:** 2026-12-23  
**Legacy Source:** `includes/functions.php:6735` (`getUsdInrRate`), `fx_rates` table

## FX & Precision Rules

| Rule | Legacy Behavior | New Implementation | Parity |
|---|---|---|---|
| FX Rate Lookup | `SELECT usd_inr FROM fx_rates WHERE rate_date = ?` with fallback to latest | `SELECT usd_inr FROM fx_rates WHERE rate_date <= ? ORDER BY rate_date DESC LIMIT 1` with latest fallback and `83.0` empty-table guard | **VERIFIED** |
| INR → USD | `amount / usd_inr` | `round2(amount / rate)` | **VERIFIED** |
| USD → INR | `amount * usd_inr` | `round2(amount * rate)` | **VERIFIED** |
| Rounding Precision | 2 decimal places (`number_format(..., 2)`) | `Math.round((value + Number.EPSILON) * 100) / 100` with `-0` normalized to `0` | **VERIFIED** |
| Campaign Currency | `campaign_details.cpl_currency` (`USD` or `INR`) | Preserved per campaign; never assumes a single global currency | **VERIFIED** |
