# M7B Legacy Status Parity Audit

**Date:** 2026-12-22  
**Legacy Source:** `../Demandflowbridge-main/modules/qa/dashboard.php` (`38–94`)

| Status Value | Legacy `dashboard.php` Pending Queue | 2.0 `QaService.getPendingQueue` & `getDashboard` | Actionable by QA |
|---|---|---|---|
| `NULL` / `''` (Blank) | Included (`$qaPendingCardSql`) | Included | Yes |
| `Pending` | Included (`$qaPendingStatuses`) | Included | Yes |
| `Pending QA` | Included (`$qaRawStatusCounts['Pending QA']`) | Included | Yes |
| `In Progress` | Included (`$qaPendingStatuses`) | Included | Yes |
| `Rework Needed` | Included (`$qaPendingStatuses`) | Included | Yes |
| `Reopened` | Included (`$qaPendingStatuses`) | Included | Yes |
| `Rectified` | Included (`$qaPendingStatuses`) | Included | Yes |
| `TBD` | **Excluded** from `$qaPendingStatuses` | **Excluded** (verified by `milestone7b.test.js`) | Separate status |
| `Qualified` / `Disqualified` / `Duplicate/Supp` | Excluded (completed) | Excluded from `PendingQueue` | Historical / Final |
