# Application UI Audit — DemandFlow Bridge 2.0

**Audit Date:** 2026-12-18  
**Scope:** All 23 routes in `apps/web/src/app/` and shared components in `packages/ui/src/` and `apps/web/src/components/`.

## 1. Pre-Standardization Findings

- **Hardcoded Tailwind Colors Detected (18 files, 127 occurrences):**
  - `apps/web/src/app/hr/employees/page.tsx` (29), `hr/payroll/page.tsx` (12), `hr/page.tsx` (12), `hr/salary/page.tsx` (9), `hr/leaves/page.tsx` (8), `hr/loans/page.tsx` (6), `hr/organization/page.tsx` (6), `hr/attendance/corrections/page.tsx` (6), `hr/attendance/page.tsx` (5), `hr/biometric-devices/page.tsx` (5), `hr/departments/page.tsx` (5), `hr/designations/page.tsx` (5), `hr/shifts/page.tsx` (5), `hr/teams/page.tsx` (5), `hr/job-functions/page.tsx` (3), `hr/attendance/my-attendance/page.tsx` (2), `login/page.tsx` (4).
  - Pages used legacy `--bg-surface`, `--border-subtle`, `bg-blue-600`, `bg-slate-50`, `bg-emerald-600`, and `dark:*` overrides instead of `--ft-*` Neumorphism tokens.
- **Responsive & Mobile Findings:**
  - `Input` and `Select` lacked `min-w-0` / `size={1}`, causing HTML's default `size="20"` to push cards past `320px`–`375px` mobile viewports.
  - `PageHeader` title/badge row lacked `flex-wrap`, and `Theme Studio` `PreviewCanvas` lacked `min-w-0 overflow-hidden`.
  - `AppShell` header lacked a compact mobile search toggle.

## 2. Post-Standardization Status

- All 17 HR pages, `dashboard/page.tsx`, `[...slug]/page.tsx`, `login/page.tsx`, `app-shell.tsx`, and `ui-states.tsx` were refactored to consume `@dfbridge/ui` components and `--ft-*` tokens / `.ft-table-wrap` / `.ft-card` / `.ft-input`.
- Re-scanning `apps/web/src` confirmed **0 hardcoded color usages** across all HR, Dashboard, and Shell files.
