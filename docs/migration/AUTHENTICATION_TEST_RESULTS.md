# Authentication & Security Test Results — Milestone 1.1

## 1. Security Audit Findings & Fixes Applied

1. **Logged-Out Token / Refresh Reuse Fixed:** Updated `AuthRepository` (`isSessionActive()`), `AuthService.refresh()`, and `AuthGuard` to verify `user_sessions.logout_time IS NULL` for `sessionId`, preventing reuse of access or refresh tokens after logout.
2. **Legacy `$2y$` Bcrypt Compatibility:** Verified `bcryptjs` `$2y$` → `$2b$` normalization against real bcrypt hashes.
3. **CSRF & Duplicate POST:** Verified `AuthGuard` rejects cookie-authenticated mutating requests without matching `X-CSRF-Token` (`403 CSRF_INVALID`), and `DuplicatePostInterceptor` blocks identical authenticated `POST`s within 15 seconds (`409 DUPLICATE_SUBMISSION`).
4. **Unauthenticated Rejection:** Verified `GET /api/v1/auth/me` without cookies/token returns `401 Unauthorized` against live NestJS API.

## 2. Test Suite Summary

- `apps/api` (`node --test dist/**/*.test.js`): **8/8 Passed**
  - `auth.compatibility.test.ts` (4/4): `$2y$` hash verify, CSRF 403, invalidated `user_sessions` rejection, 15s duplicate-POST block.
  - `ip-policy.util.test.ts` (2/2): IPv4-mapped IPv6 canonicalization, CIDR & wildcard matching.
  - `guards.test.ts` (2/2): `AuthGuard` 401, `PermissionsGuard` 403.
- **Note:** Interactive browser login with a real user's plaintext password was not executed because plaintext passwords for production user rows are not stored; hash compatibility was verified via `$2y$` bcrypt unit tests and live `users` schema inspection.
