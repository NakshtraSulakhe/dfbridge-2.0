# Shared Component Standardization — `@dfbridge/ui`

| Category | Components Standardized | File(s) | Status |
|---|---|---|---|
| **Cards & Containers** | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `StatCard`, `PageHeader`, `ChartCard`, `LoadingState`, `EmptyState`, `ErrorState` | `Card.tsx`, `StatCard.tsx`, `PageHeader.tsx`, `OverlaysAndCharts.tsx`, `apps/web/src/components/ui-states.tsx` | **VERIFIED** |
| **Buttons** | `Button` (`primary`, `secondary`, `accent`, `success`, `outline`, `ghost`, `danger`; sizes `sm`, `md`, `lg`, `icon`; `loading` spinner; active inset shadow) | `Button.tsx` | **VERIFIED** |
| **Forms & Inputs** | `Input`, `Select`, `Textarea`, `Checkbox`, `Switch`, `FormField`, `ValidationMessage` (`min-w-0`, `size={1}`, `-webkit-autofill` styling) | `Input.tsx`, `Select.tsx`, `FormControls.tsx` | **VERIFIED** |
| **Data Tables** | `DataTable` (sorting, empty state, `overflow-x-auto`), `.ft-table-wrap` across all HR modules | `DataTable.tsx`, `globals.css` | **VERIFIED** |
| **Overlays & Menus** | `Modal`, `Drawer`, `ConfirmDialog`, `Dropdown`, `DropdownButtonLabel` | `Modal.tsx`, `OverlaysAndCharts.tsx`, `Dropdown.tsx` | **VERIFIED** |
| **Navigation & Tabs** | `Sidebar`, `Header`, `Tabs`, `.ft-nav-item`, `.ft-nav-item-active` | `ShellPrimitives.tsx`, `Tabs.tsx`, `app-shell.tsx` | **VERIFIED** |
| **Status Indicators** | `Badge`, `StatusBadge`, `resolveStatusBadgeVariant()` | `Badge.tsx` | **VERIFIED** |

**Hardcoded Color Audit:** `0` hardcoded Tailwind color classes remain in `packages/ui/src/` or `apps/web/src/app/hr/*` / `dashboard` / `app-shell.tsx`.
