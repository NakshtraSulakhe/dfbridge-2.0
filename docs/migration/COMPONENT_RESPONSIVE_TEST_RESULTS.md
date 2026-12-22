# Component Responsive Test Results

**Viewports Tested:** `320×568`, `375×812`, `430×932`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `1920×1080`.

- **Cards & StatCards:** Stack cleanly 1-col on mobile (`320px–430px`), 2-col on tablet (`768px`), 3–4+ cols on laptop/desktop (`1024px–1920px`).
- **Inputs & Selects:** `min-w-0` + `size={1}` prevents horizontal overflow at `320px` and `375px`; full-width inside stacked mobile forms.
- **DataTables:** Horizontal scroll contained inside `.ft-table-wrap` (`overflow-x-auto`) with zero page-level horizontal overflow.
- **Modals & Drawers:** Responsive viewport fit (`max-w-lg` / `max-w-md` with `max-h-[70vh]` scroll and Escape/backdrop close).
- **Sidebar:** Floating raised desktop sidebar (`1024px+`), collapsible (`72px`), and mobile/tablet slide-over drawer (`<1024px`) closing on navigation and backdrop click.
