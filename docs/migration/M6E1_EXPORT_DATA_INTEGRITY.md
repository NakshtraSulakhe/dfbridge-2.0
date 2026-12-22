# M6E-1 Export Data Integrity Report

- All synthetic export test fixtures (`M6E1 Export Campaign`, form, dynamic table, lead, export job files, and `dbms_audit_logs` test rows) were cleaned up in `after()`.
- Legacy `leads` (`23,812`), `lead_files` (`19,383`), `lead_activity` (`117,428`), and `form_submissions` (`27,433`) remain untouched (`Delta = 0`).
- Zero DDL changes; legacy PHP `modules/leads/export.php` untouched.
