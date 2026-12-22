# M6D Data Integrity Report

All M6D tests used isolated synthetic campaign/form/run/lead records cleaned up in `after()` hooks along with extracted recording files.

| Table | Pre-M6D Baseline | Post-M6D Verification | Delta | Status |
|---|---|---|---|---|
| `leads` | `23812` | `23812` | `0` | VERIFIED |
| `lead_files` | `19383` | `19383` | `0` | VERIFIED |
| `lead_activity` | `117428` | `117428` | `0` | VERIFIED |
| `form_submissions` | `27433` | `27433` | `0` | VERIFIED |
| `lead_upload_runs` | `262` | `262` | `0` | VERIFIED |
| `lead_upload_rejections` | `2398` | `2398` | `0` | VERIFIED |

- Legacy PHP source files (`../Demandflowbridge-main`): Untouched.
- Schema modifications: None (`0` DDL changes).
