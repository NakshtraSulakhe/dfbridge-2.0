# Client Migration Gap Analysis — Milestone 3B Phase 0

| Area | Legacy State (`leads` + PHP) | Current 2.0 State | Gap / Action for M3B |
|---|---|---|---|
| **Client Accounts Read View** | `clients.php` full directory | `/sales/accounts` (`GET /api/v1/sales/accounts`) shows Sales-converted accounts only | Implement full `/clients` directory (`ClientsModule`) covering all `24` clients, search, tags, and campaign counts |
| **Client Create / Edit & Tags** | `clients.php` `#clientModal` (`save_client`, `tags`, `client_tags`) | Only `ConversionService.convertToClient()` inserts into `clients` | Implement manual Client CRUD + `findDuplicateClientsByNameOrDomain()` + `tags`/`client_tags` sync |
| **Client Contacts** | `client_contacts` (`22` rows), `add_contact` | Inserted only during M3A conversion | Add multi-contact listing and creation/editing under Client Detail |
| **Client Portal Users** | `client-users.php` (`client_admin`, `client_sdr`, `syncClientUserCampaignAssignments`) | Not yet implemented | Implement Client Users tab/page with `client_id` scoping and active/inactive toggle |
| **Client Billing Profiles** | `client_billing_profiles` (`0` rows), `client-billing.php` | Not yet implemented | Implement Billing Profile form with `client_sdr` read-only guard |
| **Campaign Counts (`campaigns_total`, `campaigns_live`)** | Subquery on `campaign_details` | `campaign_details` table exists in `leads` | Read `COUNT(*)` from `campaign_details` (read-only); full Campaign Management remains in M3C+ |
