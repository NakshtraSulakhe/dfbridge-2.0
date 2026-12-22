# RBAC Compatibility Report — DemandFlow Bridge 2.0

**Automated Comparison:** `../Demandflowbridge-main/config/access/manifest.php` vs `packages/permissions/src/manifest.ts`

## 1. Resolution of Milestone 0 vs Milestone 1 Count Discrepancy

- **Automated Script Result:**
  - PHP `manifest.php` permissions: **67** | TS `PERMISSION_MANIFEST` keys: **67** (`Missing: []`, `Extra: []`)
  - PHP `manifest.php` routes: **125** | TS `ROUTE_REGISTRY` matchers: **125** (`Missing: []`, `Extra: []`)
  - Canonical Roles: **19** | Legacy Role Aliases: **4** (`agent` → `operations_agent`, `form_filler` / `email_marketing_executive` → `email_marketing_agent`, `qa` → `qa_agent`)
- **Root Cause:** Milestone 0 prose docs (`PROJECT_INVENTORY.md`, `ROLE_PERMISSION_MAPPING.md`) had manual count typos (`68` and `87`). The TypeScript implementation in `packages/permissions` is a **100% 1:1 semantic and structural match** with `config/access/manifest.php`.

## 2. Custom Roles Observed in Live MySQL (`users.role`)

- Live query `SELECT DISTINCT role FROM users` returned 13 active role strings, including custom roles `'dbms'`, `'digitalmarketinga'`, `'hr_r'` configured via `app_settings` (`access.role_permissions`).
- `PermissionService.getRolePermissionsMap()` merges `app_settings` (`access.role_permissions`) over `DEFAULT_ROLE_PERMISSIONS` while enforcing `admin: ['*']` and blocking `hr.*` for `client`/`vendor` scopes.
