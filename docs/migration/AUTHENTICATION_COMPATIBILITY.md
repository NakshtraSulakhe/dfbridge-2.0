# Authentication Compatibility — DemandFlow Bridge 2.0

## 1. Password Hash Compatibility

Legacy PHP uses `password_hash($pw, PASSWORD_BCRYPT)` which produces `$2y$...` prefixes. `AuthService` normalizes `$2y$` to `$2b$` before calling `bcryptjs.compare()`, allowing all existing users to log in without password resets.

## 2. Session, Idle Timeout & Duplicate-POST Parity

- **Idle Timeout:** `SESSION_IDLE_TIMEOUT_SEC` defaults to `900` seconds (matching `CRM_SESSION_IDLE_TIMEOUT_SEC` in `includes/auth.php`).
- **Session Audit:** Login inserts a row in `user_sessions` (`login_time`), and logout sets `logout_time = NOW()`.
- **Duplicate POST Guard:** `DuplicatePostInterceptor` blocks identical authenticated `POST` payloads within 15 seconds (`409 DUPLICATE_SUBMISSION`), matching the legacy 15-second `$_SESSION['__recent_posts']` guard.
- **Brute-Force Protection:** `login_attempts` table is queried (`>= 5` attempts per IP+username in 15 minutes) and `users.is_locked` / `locked_until` are enforced identically to PHP.
- **IP Allowlist:** `user_ip_access` (`mode = 'static'`) and `app_settings` (`security.ip_access.*`) are enforced with IPv4 CIDR and wildcard matching.

## 3. Cookie & CSRF Model

- `df_access_token` (`HttpOnly`, `SameSite=Lax`, `Secure` in production)
- `df_refresh_token` (`HttpOnly`, scoped to `/api/v1/auth`)
- `df_csrf_token` (readable by frontend JS, validated against `X-CSRF-Token` header on mutating cookie-authenticated requests)
