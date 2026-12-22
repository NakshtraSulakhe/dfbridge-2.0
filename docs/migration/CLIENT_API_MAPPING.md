# Client API Mapping — Milestone 3B

| Legacy PHP Action / Page | NestJS Endpoint | Controller Method | Auth / RBAC |
|---|---|---|---|
| `clients.php` (GET) | `GET /api/v1/clients` | `listClients` | `clients.access`, `clients.directory.page`, `dashboard.client` |
| `clients.php` (ownership dropdown) | `GET /api/v1/clients/ownership-candidates` | `getOwnershipCandidates` | `clients.access` + Internal Manager |
| `findDuplicateClientsByNameOrDomain()` | `POST /api/v1/clients/check-duplicate` | `checkDuplicate` | `clients.access` |
| `clients.php?client_id=...` | `GET /api/v1/clients/:id` | `getClient` | `clients.access` + `assertCanAccessClient` |
| `clients.php` (`save_client`, create) | `POST /api/v1/clients` | `createClient` | `clients.access` + Internal Manager |
| `clients.php` (`save_client`, edit) | `PATCH /api/v1/clients/:id` | `updateClient` | `clients.access` + Internal Manager |
| `clients.php` (`add_contact`) | `POST /api/v1/clients/:id/contacts` | `addContact` | `clients.access` + Internal Manager |
| Contact edit | `PATCH /api/v1/clients/:id/contacts/:contactId` | `updateContact` | `clients.access` + Internal Manager |
| `clients.php` / `client-users.php` (GET) | `GET /api/v1/clients/:id/users` | `getUsers` | `clients.users.manage` + `assertCanAccessClient` |
| `create_client_user` | `POST /api/v1/clients/:id/users` | `createUser` | `clients.users.manage` (`client_admin` locked to own `clientId`) |
| `set_user_active` | `PATCH /api/v1/clients/:id/users/:userId/active` | `setUserActive` | `clients.users.manage` (`client_admin` locked to own `clientId`) |
| `list_client_user_campaigns` | `GET /api/v1/clients/:id/users/:userId/campaigns` | `getUserCampaigns` | `clients.users.manage` + `assertCanAccessClient` |
| `save_client_user_campaigns` | `PUT /api/v1/clients/:id/users/:userId/campaigns` | `saveUserCampaigns` | `clients.users.manage` (`client_admin` locked to own `clientId`) |
| `upsertSalesClientOwnership()` | `PUT /api/v1/clients/:id/ownership` | `updateOwnership` | `clients.access` + Internal Manager |
| `client-billing.php` (GET) | `GET /api/v1/clients/:id/billing` | `getBilling` | `clients.billing.page` + `assertCanAccessClient` |
| `client-billing.php` (`save_client_billing`) | `PUT /api/v1/clients/:id/billing` | `saveBilling` | `clients.billing.page` (blocks `client_sdr` with 403) |
| `client-campaigns.php` (GET) | `GET /api/v1/clients/:id/campaigns` | `getCampaigns` | `clients.campaigns.page` + `assertCanAccessClient` |
| `client-leads.php` (GET) | `GET /api/v1/clients/:id/leads` | `getLeads` | `clients.leads.page` + `assertCanAccessClient` |
