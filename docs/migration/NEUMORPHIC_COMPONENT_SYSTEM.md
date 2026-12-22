# Neumorphic Component System — DemandFlow Bridge 2.0

**Package:** `@dfbridge/ui` (`packages/ui/src/`)  
**Default Mode:** Neumorphism Light (`#EAEFF5` canvas/surface, `#334155` primary, `#D97706` secondary, `#0D9488` accent, `Manrope` `14px`, `18px` radius)  
**Optional Mode:** Neumorphism Dark (`#1B212E` canvas/surface, exact supplied `--ft-*` tokens)

## 1. Visual Hierarchy Rules

| Surface Type | Shadow Treatment | Border / Radius | Usage |
|---|---|---|---|
| **Raised Container** | `--ft-card-shadow` (dual-direction) | `--ft-card-border`, `--ft-radius` (`18px`) | `Card`, `StatCard`, `ChartCard`, `Sidebar`, `Header`, `DataTable`, `Modal`, `Drawer` |
| **Inset Control** | `--ft-inset-shadow` | `1px solid var(--ft-border-color)`, `--ft-radius-sm` (`11px`) | `Input`, `Select`, `Textarea`, `Checkbox`, `Switch` track, active `.ft-nav-item-active`, pressed buttons |
| **Hover Elevation** | `--ft-card-shadow-hover` / subtle raised shadow | Smooth `--ft-anim-duration` (`280ms`) `--ft-anim-ease` | Interactive cards, buttons, `.ft-nav-item:hover` |
| **Semantic Status** | `--ft-*-soft` tint + `--ft-*` text | `rounded-full` pill | `Badge`, `StatusBadge`, `ErrorState`, form validation |
