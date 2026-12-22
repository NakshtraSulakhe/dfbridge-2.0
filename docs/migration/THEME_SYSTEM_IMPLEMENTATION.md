# Global UI Design System & Theme Studio Implementation

**Status:** `TESTED` (Build, Typecheck, Web Tests & Live Browser Verification Passed)  
**Default Theme:** **Neumorphism Light** (`data-theme="light"`, `data-style="neumorphism"`)  
**Dark Theme:** User-selectable (**Neumorphism Dark**, persisted in `localStorage`)

---

## 1. Architecture Summary

- **Design Tokens (`packages/ui/src/theme/tokens.ts`):**
  - Defines `DEFAULT_THEME_CONFIG` (`mode: 'light'`, `style: 'neumorphism'`, `palette: 'slate-amber-teal'`, `font: 'manrope'`, `fontSize: 14`, `borderRadius: 18`, `shadowIntensity: 'standard'`, `sidebarStyle: 'floating'`, `animationIntensity: 'elastic'`, `density: 'comfortable'`).
  - Preserves exact supplied `--ft-*` variables for `DARK_NEUMORPHISM_VARS` (`#1B212E` canvas/surface, `#334155` primary, `#D97706` secondary, `#0D9488` accent, `18px` radius, `Manrope` 14px, Elastic Spring `cubic-bezier(0.34, 1.56, 0.64, 1)`).
  - Provides balanced `LIGHT_NEUMORPHISM_VARS` (`#EAEFF5` canvas/surface, `#0F172A` text, `#475569` muted text, soft raised/inset neumorphic shadows).
  - Supports 5 visual styles (`neumorphism`, `glassmorphism`, `minimal`, `soft-modern`, `executive`), 4 accent palettes, 3 font families (`Manrope`, `Inter`, `Plus Jakarta Sans`), and dynamic CSS variable resolution.

- **Zero-Flash Hydration & Persistence (`apps/web/src/app/layout.tsx` & `providers.tsx`):**
  - Loads `Manrope`, `Inter`, `Plus_Jakarta_Sans`, and `JetBrains_Mono` via `next/font/google`.
  - Runs an inline pre-hydration script in `<head>` reading `df_theme_config_v2` (or legacy `df_theme`).
  - **Never reads `prefers-color-scheme`** — a fresh browser session without saved `localStorage` always opens in **Neumorphism Light**.

- **Floating Application Shell (`apps/web/src/components/app-shell.tsx`):**
  - Uses `@dfbridge/ui` `Sidebar` and `Header` primitives with **Left Floating Sidebar** (`floating={config.sidebarStyle === 'floating'}`) and independent scrollbars for sidebar navigation (`overflow-y-auto`) and `<main>` content (`overflow-y-auto`).
  - Includes header Light/Dark toggle and Theme Studio quick link (`/design-system/theme-studio`).

- **Theme Studio (`apps/web/src/app/design-system/theme-studio/page.tsx`):**
  - Interactive live preview of all shared `@dfbridge/ui` components using isolated sample preview data, Light/Dark side-by-side comparison, Save to `localStorage`, Reset to Defaults (Neumorphism Light), and CSS variable export.
