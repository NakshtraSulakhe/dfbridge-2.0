# Authentication Design — DemandFlow Bridge 2.0

## 1. Session & Token Architecture

- **HTTP-Only Cookies:**
  - `df_access_token`: Short-lived JWT (`SESSION_IDLE_TIMEOUT_SEC`, default 900s), `HttpOnly`, `SameSite=Lax`.
  - `df_refresh_token`: 7-day refresh JWT scoped to `/api/v1/auth`, `HttpOnly`, `SameSite=Lax`.
  - `df_csrf_token`: Double-submit CSRF token readable by frontend JS and required in `X-CSRF-Token` on all mutating cookie-authenticated requests.
- **Password Verification:** Compatible with legacy PHP `password_hash()` (`$2y$` bcrypt hashes normalized to `$2b$` for `bcryptjs`).
- **Brute-Force & Lockout:** Checks `login_attempts` (max 5 failed attempts per IP+username in 15 min) and `users.is_locked` / `locked_until`.
- **IP Allowlist:** Enforces `user_ip_access` (`open` vs `static` CIDR/wildcard rules) and `app_settings` (`security.ip_access.*`), matching legacy PHP rules.
- **Audit Trail:** Inserts/closes rows in `user_sessions` on login/logout.
