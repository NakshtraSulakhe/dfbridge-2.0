# M6D Final Data Integrity Report

| Table | Baseline Count | Post-Audit Count | Delta | Status |
|---|---|---|---|---|
| `leads` | `23812` | `23812` | `0` | VERIFIED |
| `lead_files` | `19383` | `19383` | `0` | VERIFIED |
| `lead_activity` | `117428` | `117428` | `0` | VERIFIED |
| `form_submissions` | `27433` | `27433` | `0` | VERIFIED |
| `lead_upload_runs` | `262` | `262` | `0` | VERIFIED |
| `lead_upload_rejections` | `2398` | `2398` | `0` | VERIFIED |

- All synthetic test campaigns, dynamic tables, upload runs, rejections, leads, and recording files were cleaned up in `after()` hooks.
- Zero production rows or legacy PHP files were modified.
