# M6D Test, Build & Browser QA Results

## 1. M6D Integration Suite (`milestone6d.test.ts`)
- Command: `node --env-file=.env --test apps/api/dist/modules/leads/milestone6d.test.js`
- Result: **4 / 4 PASS** (0 failed, 0 skipped):
  1. `resolves GAP-M6C-02: evaluateDuplicateLimit matches PHP dfDuplicateValidateInput for 0, 1, 2, 3` — PASS
  2. `generates legacy 15-base + custom CSV and XLSX templates and blocks unassigned agents` — PASS
  3. `rejects zip-slip paths and duplicate/missing headers before importing` — PASS
  4. `processes partial-success bulk upload with ZIP recordings, batch/DB duplicate limits (limit=2), rejections, idempotency & RBAC` — PASS

## 2. Full Workspace Builds & Tests
- `pnpm --filter @dfbridge/api build`: **PASS**
- `pnpm -r test` (with `.env`): **PASS** across all 9 packages (`apps/api`: 57/57, `apps/web`: 2/2, `packages/permissions`: 6/6, `packages/database`: 3/3, `packages/ui`: 2/2)
- `pnpm --filter @dfbridge/web typecheck`: **PASS** (`0` errors)
- `NEXT_DIST_DIR=.next-verify pnpm --filter @dfbridge/web build`: **PASS** (`41/41` routes; `/leads/bulk-upload` `5.06 kB`)

## 3. Authenticated Browser QA (`/leads/bulk-upload`)
- **Account:** `qa_ui_tester_local` (`operations_manager` during QA, restored to `manager_director` afterward; credentials excluded).
- **Functional:** Loaded `campaigns`, `meta`, and `runs` (`200`), switched campaigns (`106` → `87`), verified `XLSX`/`CSV` template links, CSV/ZIP upload inputs, and Import History (`262` runs) with rejection report links (`0` console errors; live upload into production campaign intentionally skipped).
- **8-Viewport Light/Dark Matrix:** Tested across `320×720`, `375×812`, `430×932`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `1920×1080` in both Light & Dark themes (**PASS**).
- **Screenshots:** [m6d-bulk-1440-light.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6d-bulk-1440-light.png), [m6d-bulk-1440-dark.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6d-bulk-1440-dark.png), [m6d-bulk-375-light.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6d-bulk-375-light.png).
