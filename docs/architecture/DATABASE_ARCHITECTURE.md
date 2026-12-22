# Database Architecture — DemandFlow Bridge 2.0

## 1. Core Principles

- **Driver:** `mysql2/promise` exclusively. **No ORM** (no Prisma, TypeORM, Sequelize, or Drizzle).
- **Shared Pool:** Single pool (`connectionLimit: 15`, `maxIdle: 10`, `queueLimit: 100`, `timezone: 'Z'`, `enableKeepAlive: true`).
- **Parameterized SQL:** All queries use `?` placeholders via `queryRows`, `queryOne`, `executeSql`.
- **Transactions:** Multi-table mutations use `withTransaction(async (conn) => ...)` with automatic `rollback()` on error.
- **Slow Query Monitoring:** Queries exceeding `DB_SLOW_QUERY_MS` (default `250ms`) emit structured warnings.
- **Non-Destructive Compatibility:** Preserves all **216 existing tables** (116 core + 100 `leads_TG_*` dynamic campaign lead tables).
- **Migration Tracking:** `schema_migrations_v2` tracks versioned DDL migrations explicitly; no runtime DDL during HTTP requests.
