# Client UI Mapping — Milestone 3B

| Legacy PHP View | New Next.js Route / UI | Key Components | Theme & Responsive Parity |
|---|---|---|---|
| `modules/clients/clients.php` | `/clients` (`apps/web/src/app/clients/page.tsx`) | 7-col table, Search card, Add/Edit Client modal (`#clientModal`), Client Info Quick Preview modal (`#clientInfoModal`) | `@dfbridge/ui`, Light/Dark, `ft-table-wrap` |
| `clients.php?client_id=...` + `client-users.php` + `client-billing.php` + `client-campaigns.php` | `/clients/[id]` (`apps/web/src/app/clients/[id]/page.tsx`) | 5-tab detail (`Overview & Contacts`, `Portal Users`, `Sales Ownership`, `Billing Profile`, `Campaigns & Leads`) + Contact/User modals | `@dfbridge/ui`, Light/Dark, responsive grids |
