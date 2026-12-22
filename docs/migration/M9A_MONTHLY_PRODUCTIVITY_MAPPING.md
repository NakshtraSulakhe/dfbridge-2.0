# M9A Monthly Productivity Mapping

**Date:** 2026-12-22

- Monthly targets are stored in `productivity_targets` (`220` rows) keyed by `(agent_id, year, month)` with `working_days`, `daily_target`, `monthly_target`.
- Monthly locks and snapshots (`productivity_month_locks`, `productivity_month_snapshots`, `productivity_day_snapshots`) currently have `0` rows in `leads` DB.
