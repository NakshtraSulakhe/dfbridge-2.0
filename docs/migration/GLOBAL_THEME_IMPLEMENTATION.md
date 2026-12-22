# Global Theme Implementation — DemandFlow Bridge 2.0

## 1. Final Global Configuration

- **Design System:** Neumorphism (`data-style="neumorphism"`)
- **Default Mode:** **Light** (`data-theme="light"`, `#EAEFF5` canvas/surface, `#0F172A` text)
- **Optional Mode:** **Dark** (`data-theme="dark"`, exact supplied `#1B212E` canvas/surface, `#F8FAFC` text)
- **Palette:** Primary Slate (`#334155`), Secondary Amber (`#D97706`), Accent Teal (`#0D9488`)
- **Typography:** `Manrope` (`next/font/google`), default base font size `14px` (`--ft-font-size: 14px`)
- **Border Radius:** `18px` (`--ft-radius: 18px`, `--ft-radius-sm: 11px`, `--ft-radius-lg: 24px`)
- **Navigation:** Left Floating Sidebar (`Sidebar` + `Header` primitives) with independent sidebar and content scrollbars

## 2. Zero-Flash Persistence

- `apps/web/src/app/layout.tsx` executes a pre-hydration `<script>` reading `df_theme_config_v2` / `df_theme` from `localStorage`.
- When no saved preference exists, the application **always defaults to Neumorphism Light** and never reads OS `prefers-color-scheme`.
- `apps/web/src/components/providers.tsx` exposes `useTheme()` (`theme`, `config`, `toggleTheme`, `setMode`, `updateConfig`, `saveConfig`, `resetConfig`).

## 3. Shared Component & CSS Primitives

- `@dfbridge/ui` (`packages/ui/src/components/`): `Button`, `Card`, `Input`, `Select`, `Badge`, `StatCard`, `PageHeader`, `Tabs`, `Modal`, `Dropdown`, `DataTable`, `Sidebar`, `Header`.
- `apps/web/src/app/globals.css`: `@source "../../../packages/ui/src"`, `--ft-*` light/dark tokens, `.ft-card`, `.ft-input`, `.ft-btn*`, `.ft-table-wrap`, `-webkit-autofill` dark/light normalization, `:focus-visible`, and `prefers-reduced-motion`.
