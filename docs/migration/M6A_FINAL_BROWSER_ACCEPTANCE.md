# M6A Final Browser Acceptance — Authenticated QA

**Date:** 2026-12-18  
**Route:** `/leads/entry` (`http://localhost:3000/leads/entry`)  
**QA Account:** `qa_ui_tester_local` (`id = 1000000`, non-production local QA account; credentials excluded)  
**Design System:** Neumorphism Light (default) & Neumorphism Dark, `Manrope` `14px`, `18px` radius

## 1. Authentication & Security Checks
- **Unauthenticated API Guard:** `GET /api/v1/leads/entry/campaigns`, `GET /api/v1/leads/entry/campaigns/1/form`, `POST /api/v1/leads/entry`, and `GET /api/v1/leads/files/1` all returned `401 Unauthorized` without a session.
- **Unauthorized Role (`manager_director`):** Signed in on `/login` as `qa_ui_tester_local` (`manager_director`). Navigating to `/leads/entry` loaded the shell while `GET /api/v1/leads/entry/campaigns` returned `403 PERMISSION_DENIED` (`"You are not authorized to perform this action"`).
- **Authorized Role (`operations_manager`):** Temporarily switched `qa_ui_tester_local` (`id = 1000000`) to `operations_manager` for read-only UI QA, then restored `role = 'manager_director'` afterwards.
- **Duplicate Check PII Check:** `POST /api/v1/leads/entry/check-duplicate` with `qa.check@example.test` returned `201` with `{"duplicates":[],"suppression":{"suppressed":false,"domain":"example.test"},"hasBlocker":false}` — zero lead PII exposed.

## 2. Lead-Entry Interface Verification (Read-Only)
- **Campaign Selector:** Loaded **61** authorized Active/Live campaigns (`GET /api/v1/leads/entry/campaigns` → `200`). Defaulted to `1020 CMMS (TG-1020-017) — 1010-1020` (`id = 106`).
- **Campaign Switching:** Switched to `1020 HRIS - 1 to 10 Employee Size (TG-1020-018)` (`id = 107`); `GET /api/v1/leads/entry/campaigns/107/form` returned `200`, updated badges (`TG-1020-018`, `Live`), and reloaded the 14-field form (`leads_tg_1020_018`).
- **Field & Upload Controls:** Verified 15 labels, 13 required fields with `*` markers, select options (`Employee Size`, `Country`, `cq1`), `Agent Comments` textarea, Call Recording upload (`accept=".mp3,.wav,.m4a,.aac,.ogg"`), `"Check Duplicates & Suppression"`, `"Clear Form"`, and `"Submit Lead"`.
- **Live Business Campaign Submission:** Intentionally **NOT EXECUTED** in the browser to avoid inserting test leads into existing business campaign tables (full 5-table persistence, file upload/download, rollback cleanup, and 90-day suppression are verified in `milestone6a.test.ts` `6/6 PASS` using isolated synthetic fixtures).

## 3. Defects Found & Fixed During QA
1. **Double Asterisk (`* *`) on Legacy Field Labels:** Custom question label `"When is your company planning to implement new software?*"` rendered `* *`. Fixed in [page.tsx](file:///c:/Users/nakshtra_sulakhe/Desktop/CRM_2.0/demandflow-bridge-2/apps/web/src/app/leads/entry/page.tsx) by trimming trailing `*` before rendering the required marker. Re-tested: **PASS**.
2. **Blur + Click Duplicate-Check Race (`409 DUPLICATE_SUBMISSION`):** Typing an email and immediately clicking `"Check Duplicates & Suppression"` fired `onBlur` and `onClick` concurrently. Fixed in [page.tsx](file:///c:/Users/nakshtra_sulakhe/Desktop/CRM_2.0/demandflow-bridge-2/apps/web/src/app/leads/entry/page.tsx) with a synchronous `dupCheckInFlightRef` guard. Re-tested: single `POST /leads/entry/check-duplicate` → `201`, zero `409` errors, zero console errors: **PASS**.

## 4. 7-Viewport Responsive & Theme Matrix (`0` Horizontal Overflow)

| Viewport | Neumorphism Light (`scrollWidth / innerWidth`) | Neumorphism Dark (`scrollWidth / innerWidth`) |
|---|---|---|
| `320×720` | `320 / 320` (**PASS**) | `320 / 320` (**PASS**) |
| `375×812` | `375 / 375` (**PASS**) | `375 / 375` (**PASS**) |
| `430×932` | `430 / 430` (**PASS**) | `430 / 430` (**PASS**) |
| `768×1024` | `768 / 768` (**PASS**) | `768 / 768` (**PASS**) |
| `1024×768` | `1024 / 1024` (**PASS**) | `1024 / 1024` (**PASS**) |
| `1440×900` | `1440 / 1440` (**PASS**) | `1440 / 1440` (**PASS**) |
| `1920×1080` | `1920 / 1920` (**PASS**) | `1920 / 1920` (**PASS**) |

- **Console Errors:** `0`
- **Network/API Errors (after fix):** `0`
- **Screenshots:**
  - [m6a-entry-1440-light.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6a-entry-1440-light.png)
  - [m6a-entry-1440-dark.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6a-entry-1440-dark.png)
  - [m6a-entry-375-light.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6a-entry-375-light.png)
  - [m6a-entry-375-dark.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6a-entry-375-dark.png)
  - [m6a-entry-320-light.png](file:///C:/Users/nakshtra_sulakhe/.gemini/antigravity/brain/7ff9b76f-ba3b-493d-b7e6-2adbb1d48925/screenshots/m6a-entry-320-light.png)

## 5. Database Integrity Check
- `leads`: `23812` (`Delta = 0`)
- `lead_files`: `19383` (`Delta = 0`)
- `lead_activity`: `117428` (`Delta = 0`)
- `form_submissions`: `27433` (`Delta = 0`)
