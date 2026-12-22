# Permission Engine — DemandFlow Bridge 2.0

## 1. Central Package (`@dfbridge/permissions`)

Preserves 100% parity with legacy PHP `includes/auth.php`, `config/access/manifest.php`, and `config/access/navigation.php`:

- **19 Canonical Roles** + **4 Legacy Aliases** (`agent` → `operations_agent`, `form_filler` / `email_marketing_executive` → `email_marketing_agent`, `qa` → `qa_agent`).
- **67 Permission Keys** + **125 Route/Endpoint Matchers** with `legacyPermissions` aliasing.
- **Wildcard Support:** `*` (admin) and `prefix.*` matching.
- **Hardcoded Scope Guardrail:** Client (`client_*`) and Vendor (`vendor_*`) users are strictly denied all `hr.*` permissions regardless of `app_settings` overrides.

## 2. Backend Enforcement

- `AuthGuard` and `PermissionsGuard` are registered globally in `AppModule`.
- Controllers declare `@RequirePermission(...)` and `@RequireRole(...)`; unauthenticated routes must explicitly opt in with `@Public()`.
- Dynamic role-permission overrides are loaded from `app_settings` (`access.role_permissions`) with 30-second in-memory caching.
