# M6A Data Integrity Report

All M6A integration tests used isolated synthetic campaigns (`M6ATST_*`, `M6APAU_*`), a synthetic form (`M6A Test Form`), synthetic dynamic tables, and synthetic leads cleaned up in `after()` hooks along with uploaded test files.

| Table | Pre-M6A Baseline | Post-M6A Verification | Delta | Status |
|---|---|---|---|---|
| `leads` | `23812` | `23812` | `0` | VERIFIED |
| `lead_files` | `19383` | `19383` | `0` | VERIFIED |
| `lead_activity` | `117428` | `117428` | `0` | VERIFIED |
| `form_submissions` | `27433` | `27433` | `0` | VERIFIED |
| `campaigns` | `101` | `101` | `0` | VERIFIED |
| `forms` | `27` | `27` | `0` | VERIFIED |

- Legacy PHP source files (`../Demandflowbridge-main`): Untouched.
- Schema modifications: None (`0` DDL migrations needed; existing `leads`, `form_submissions`, `lead_activity`, `lead_files`, and `leads_<campaign_code>` tables reused).
