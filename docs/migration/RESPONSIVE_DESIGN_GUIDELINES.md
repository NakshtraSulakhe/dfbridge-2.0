# Responsive Design Guidelines — DemandFlow Bridge 2.0

## 1. Breakpoints & Layout Behavior

| Device Range | Width | Sidebar | Header | Content & Tables |
|---|---|---|---|---|
| Small / Standard Mobile | `320px–430px` | Slide-over mobile drawer | Compact logo, menu toggle, expandable search, theme toggle, profile | 1-col stacked cards/forms, `overflow-x-auto` tables, wrapped `PageHeader` |
| Large Mobile | `431px–767px` | Slide-over mobile drawer | Breadcrumb hidden, compact controls | 1–2 col grids, full-width inputs |
| Tablet | `768px–1023px` | Slide-over drawer | Breadcrumbs + compact search toggle | 2-col forms/cards, `overflow-x-auto` tables |
| Laptop / Desktop | `1024px–1920px+` | Left floating sidebar (collapsible) | Full breadcrumbs + inline search + Theme Studio + theme toggle + notifications + profile | Multi-col KPI grids & forms, full tables |

## 2. Mobile Overflow & Scrollbar Rules

- `html, body`: `min-height: 100svh; width: 100%; overflow-x: hidden;`.
- `AppShell`: `h-[100svh] w-full overflow-hidden`, with independent `overflow-y-auto` on `<nav>` (sidebar) and `<main>` (content).
- All `@dfbridge/ui` `Input` (`size={1}`, `min-w-0`) and `Select` (`min-w-0`) components prevent HTML intrinsic `size="20"` expansion inside CSS Grid/Flex containers.
