# Client Final Legacy Parity Audit — Milestone 3B

**Legacy Sources:** `../Demandflowbridge-main/modules/clients/{clients,client-users,client-billing,client-campaigns,client-leads}.php`, `includes/functions.php`

---

## 1. Client Directory Parity (`/clients` vs `clients.php`)

| Legacy Feature / Column | Label / Behavior | New Implementation (`/clients`) | Status |
|---|---|---|---|
| Col 1 | `Client` (`name`, `client_code`, `industry`, `contacts_count`) | `Link` to `/clients/[id]` + metadata subline | **VERIFIED** |
| Col 2 | `Owner` (`ou.full_name`) | `c.ownerName || '—'` | **VERIFIED** |
| Col 3 | `Manager` (`mu.full_name`) | `c.managerName || '—'` | **VERIFIED** |
| Col 4 | `Campaigns` (`campaigns_total`) | Right-aligned monospace `c.campaignsTotal` | **VERIFIED** |
| Col 5 | `Live` (`campaigns_live`) | Right-aligned monospace `c.campaignsLive` | **VERIFIED** |
| Col 6 | `Assigned` (`assigned_at` + `by assigned_by_name`) | Formatted timestamp + `by ...` | **VERIFIED** |
| Col 7 | `Action` (`Open` modal + `Edit` modal) | `Eye` (`#clientInfoModal` preview) + `Pencil` (Edit modal) | **VERIFIED** |
| Search & Ordering | `q` (`client_code`, `name`, `website`, `industry`), `ORDER BY c.created_at DESC` | Server-side `LIKE` query + `ORDER BY c.created_at DESC` | **VERIFIED** |
| States | Loading, Empty, Error | `LoadingState`, `EmptyState`, `ErrorState` | **VERIFIED** |

## 2. Client Form & Quick Preview Parity (`#clientModal` & `#clientInfoModal`)

| Field / Control | Legacy Label & Type | Required / Rule | New Implementation | Status |
|---|---|---|---|---|
| `client_code` | Client Code (Text) | Required, unique | `Input` + conflict check | **VERIFIED** |
| `name` | Client Name (Text) | Required | `Input` | **VERIFIED** |
| `website` | Website (Text) | Optional, extracts `website_domain` | `Input` + `extractDomain()` | **VERIFIED** |
| `industry` | Industry (Text) | Optional | `Input` | **VERIFIED** |
| `country` | Country (Text) | Optional | `Input` | **VERIFIED** |
| `tags` | Tags (Text) | Comma/newline -> `tags` + `client_tags` | `Input` + transactional sync | **VERIFIED** |
| `notes` | Notes (Textarea) | Optional | `Textarea` | **VERIFIED** |
| Duplicate Check | `findDuplicateClientsByNameOrDomain()` | `website_domain` OR `name LIKE` | `POST /clients/check-duplicate` | **VERIFIED** |
| `#clientInfoModal` | Quick preview popup | Displays code, website, industry, HQ, owner, manager, tags, counts, full profile link | Quick Preview `Modal` | **VERIFIED** |

## 3. Contacts, Portal Users, Ownership, Billing & Campaigns (`/clients/[id]`)

- **Client Contacts (`client_contacts`):** Create/edit (`name`, `email`, `phone`, `title`) — **VERIFIED** in API/DB tests.
- **Portal Users (`client-users.php`):** `client_admin` & `client_sdr` creation, active toggle, `syncClientUserCampaignAssignments()`, cross-client isolation — **VERIFIED** in API/DB tests.
- **Sales Ownership (`sales_client_ownership`):** Owner/manager assignment & attribution matching `getSalesOwnerForClient()` / `upsertSalesClientOwnership()` — **VERIFIED** in API/DB tests.
- **Billing Profiles (`client_billing_profiles`):** All 11 legacy fields, `client_sdr` read-only `403` guard — **VERIFIED** in API/DB tests.
- **Client Campaigns & Delivered Leads (Read-Only):** `crmCampaignDisplayName()` formatting & client scoping — **VERIFIED** in API/DB tests.
