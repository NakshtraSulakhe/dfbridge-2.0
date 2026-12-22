# Milestone 1.1 — Foundation Validation, Security Audit & Legacy Compatibility

## 1. Executive Summary

Milestone 1.1 audited the Milestone 1 codebase against the legacy PHP source and live local MySQL database (`leads`), resolving two critical compatibility defects before Milestone 2:

1. **Removed non-existent `users.designation` column** from `AuthRepository` queries after inspecting live `SHOW COLUMNS FROM users`.
2. **Closed session-invalidation gap** by checking `user_sessions.logout_time IS NULL` in both `AuthGuard` and `AuthService.refresh()`.
3. **Resolved RBAC count discrepancy** via automated comparison: `packages/permissions` matches `config/access/manifest.php` **100% (19 roles, 4 aliases, 67 permission keys, 125 route matchers)**.

## 2. Verification Matrix

- **Passed:** Monorepo build, TypeScript typecheck (8/8 projects), 21/21 unit & compatibility tests, live `/api/v1/health` (200), live `/api/v1/health/database` (200, 216 tables), live `/api/v1/auth/me` unauthenticated guard (401), legacy PHP source untouched.
- **Blocked:** Live Redis (`/api/v1/health/redis` returned 503 `ECONNREFUSED`), live BullMQ job execution, and Docker Compose + Nginx runtime verification — all blocked solely because Docker Desktop daemon is not running on the host machine.
