# HRMS Authorization Test Results

**Execution Date:** 2026-12-18

1. **Unauthenticated API Access:** `GET /api/v1/hrms/employees` without session cookies returned `401 Unauthorized`.
2. **Session Invalidation on Logout:** `POST /api/v1/auth/logout` invalidated `user_sessions`; subsequent `GET /api/v1/auth/me` returned `401 Unauthorized`.
3. **CSRF Enforcement:** `POST /api/v1/hrms/attendance/punch-in` with valid session cookies but missing `X-CSRF-Token` returned `403 CSRF_INVALID`.
4. **Role-Based Navigation & External Guardrail (`packages/permissions/src/permissions.test.ts`):**
   - Verified `admin` sees HR & System menus while external `client_admin` / `vendor_admin` never receive `hr.*` permissions (`6/6 PASS`).
5. **Payslip Isolation (`apps/api/src/modules/hrms/milestone2c.test.ts`):**
   - Verified non-HR user (`role: 'agent'`, `id: 999999`) requesting employee `1`'s payslips or PDF receives `403 ForbiddenException`.
6. **Privilege Escalation Guard (`apps/api/src/modules/hrms/milestone2a.test.ts`):**
   - Verified non-admin users are forbidden from assigning administrative roles (`5/5 PASS`).
