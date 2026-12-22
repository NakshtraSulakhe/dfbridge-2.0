# Database Directory — DemandFlow Bridge 2.0

- `migrations/` — Versioned, non-destructive SQL migration scripts tracked in `schema_migrations_v2`.
- `seeds/` — Idempotent seed scripts for reference data (never overwrite production records).

> **Strict Rule:** Do not drop, truncate, or alter existing legacy tables without explicit migration planning and backup verification. All queries in `apps/api` and `apps/worker` use `mysql2/promise` with parameterized SQL (no ORM).
