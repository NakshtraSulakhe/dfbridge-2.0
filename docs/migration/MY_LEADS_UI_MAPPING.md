# My Leads UI Mapping (M6B)

| Legacy UI (`modules/leads/my-leads.php`) | Next.js (`/leads/my`) | `@dfbridge/ui` & Layout |
|---|---|---|
| Page header + `+ New Lead` | `PageHeader` + `Link href="/leads/entry"` + `Button` | Shown when user has `leads.entry` / `leads.entry.page` |
| 6-control filter bar (`campaign_id`, `search`, `qa_status`, `date_from`, `date_to`, `per_page`, `Apply`, `Clear`) | `Card` + responsive `grid-cols-1 sm:grid-cols-2 lg:grid-cols-6` | `Select`, `Input`, `Button`, `aria-label="Clear filters"` |
| Toolbar (`Showing X of Y leads`, active filters, rows/page) | `CardHeader` + `Badge` pills | Displays active filter count & per-page count |
| 8-column table (`SR No.`, `Date`, `Lead`, `Contact`, `Company`, `Campaign`, `QA / Comments`, `Actions`) | Desktop `table` (`lg:block`) + Mobile/Tablet cards (`lg:hidden`) | Sortable headers (`Date`, `Lead`, `Company`, `Campaign`, `QA / Comments`), `View` (`/leads/[id]`), `Edit` (`/leads/[id]?edit=1` only when `can_edit`) |
| Pagination (`Prev`, `Next`) | Footer bar with `Page X of Y` | Preserves current filters & sort state |
