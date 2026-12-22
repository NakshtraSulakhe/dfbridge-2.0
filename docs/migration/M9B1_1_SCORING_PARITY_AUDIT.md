# M9B-1.1 Scoring Parity Audit

**Date:** 2026-12-22

- **FunnelTrack Points (`includes/functions.php:14461-14490`):** `Email Marketing: 0.25`, `Marketing Qualified Leads: 1.0`, `HQL: 2.0`, `Call Back: 2.0`, `BANT: 3.0`, `Appointment Generation: 5.0` — **VERIFIED**.
- **Campaign MQL Factors (`includes/functions.php:3683-3689`):** `MQL: 1.0`, `BANT: 2.5`, `Appointment Generation: 10.0`, `Email Marketing: 10.0/60.0` — **VERIFIED**.
- **Extra Lead Bonuses (`includes/functions.php:3691-3696`):** `MQL: 100`, `BANT: 250`, `Appointment Generation: 1000` — **VERIFIED**.
- **Lead Eligibility (`includes/functions.php:14605-14612`):** Only `qa_status = 'Qualified'` within `[dateFrom 00:00:00, dateTo 23:59:59]` contributes points; `Disqualified`, `Pending`, and `Duplicate` are excluded — **VERIFIED**.
