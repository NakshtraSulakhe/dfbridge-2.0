# Theme Token Reference (`--ft-*`)

**Source:** `packages/ui/src/theme/tokens.ts` and `apps/web/src/app/globals.css`

## 1. Core Brand & Semantic Tokens

| Token | Neumorphism Light (Default) | Neumorphism Dark (Supplied) |
|---|---|---|
| `--ft-primary` | `#334155` | `#334155` |
| `--ft-secondary` | `#D97706` | `#D97706` |
| `--ft-accent` | `#0D9488` | `#0D9488` |
| `--ft-canvas` | `#EAEFF5` | `#1B212E` |
| `--ft-surface` | `#EAEFF5` | `#1B212E` |
| `--ft-sidebar-bg` | `#EAEFF5` | `#1B212E` |
| `--ft-text` | `#0F172A` | `#F8FAFC` |
| `--ft-text-muted` | `#475569` | `#94A3B8` |
| `--ft-border-color` | `#D4DCE7` | `#283242` |
| `--ft-radius` | `18px` | `18px` |
| `--ft-radius-sm` | `11px` | `11px` |
| `--ft-radius-lg` | `24px` | `24px` |
| `--ft-font-size` | `14px` | `14px` |
| `--ft-anim-duration` | `280ms` | `280ms` |
| `--ft-anim-ease` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | `cubic-bezier(0.34, 1.56, 0.64, 1)` |

## 2. Backward-Compatible Aliases (`globals.css`)
- `--bg-app: var(--ft-canvas)`
- `--bg-surface: var(--ft-surface)`
- `--bg-sidebar: var(--ft-sidebar-bg)`
- `--text-primary: var(--ft-text)`
- `--text-muted: var(--ft-text-muted)`
- `--border-subtle: var(--ft-border-color)`
- `--accent: var(--ft-accent)`
