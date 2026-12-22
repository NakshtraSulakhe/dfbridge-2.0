# Milestone 3B — Client Management & Client Ownership Implementation

## Backend (`apps/api/src/modules/clients/`)
- `clients.module.ts` — Registered in `apps/api/src/app.module.ts`.
- `clients.service.ts` — Implements:
  - Client directory (`listClients`) with `sales_client_ownership`, `client_tags`+`tags`, `client_contacts` counts, and `campaign_details` (`campaignsTotal`, `campaignsLive`).
  - Client CRUD (`saveClient`) inside `withTransaction` with `client_code` uniqueness check, `extractDomain()` normalization, and `tags`/`client_tags` sync.
  - Duplicate client detection (`findDuplicateClients`).
  - Client detail (`getClientById`) returning `client`, `contacts`, `billing`, `users`, and `campaigns`.
  - Contact management (`addContact`, `updateContact`).
  - Client portal users (`getClientUsers`, `createClientUser`, `setClientUserActive`, `getClientUserCampaigns`, `saveClientUserCampaigns`) including `syncClientUserCampaignAssignments()`.
  - Sales ownership (`updateClientOwnership`, `getOwnershipCandidates`).
  - Billing profile (`getBillingProfile`, `upsertBillingProfile`) enforcing `client_sdr` read-only access.
  - Read-only client campaigns (`crmCampaignDisplayName` formatting) and delivered leads (`getClientCampaigns`, `getClientLeads`).
- `clients.controller.ts` — Exposes `/api/v1/clients/*` guarded by `JwtAuthGuard` and `PermissionsGuard`.

## Frontend (`apps/web/src/app/clients/`)
- `/clients` (`page.tsx`) — Legacy 7-column directory, search bar, Add/Edit Client modal (`#clientModal` parity + duplicate check), and Client Info Quick Preview modal (`#clientInfoModal` parity).
- `/clients/[id]` (`[id]/page.tsx`) — 5-tab full Client Profile (`Overview & Contacts`, `Portal Users`, `Sales Ownership`, `Billing Profile`, `Campaigns`).
