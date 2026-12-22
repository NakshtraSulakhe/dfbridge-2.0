# M6C Data Integrity Report

All M6C tests used isolated synthetic campaign/form/lead records cleaned up in `after()` hooks.

| Table | Pre-M6C Baseline | Post-M6C Verification | Delta | Status |
|---|---|---|---|---|
| `leads` | `23812` | `23812` | `0` | VERIFIED |
| `lead_files` | `19383` | `19383` | `0` | VERIFIED |
| `lead_activity` | `117428` | `117428` | `0` | VERIFIED |
| `form_submissions` | `27433` | `27433` | `0` | VERIFIED |
| `qa_audit_logs` | `35741` | `35741` | `0` | VERIFIED |

- Legacy PHP source files (`../Demandflowbridge-main`): Untouched.
- Schema modifications: None (`0` DDL changes).
