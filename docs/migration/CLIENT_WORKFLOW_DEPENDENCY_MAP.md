# Client Workflow & Dependency Map — Milestone 3B Phase 0

## Upstream Dependencies
1. **Authentication & RBAC (M1):** `users` (`client_id` column), `clients.access`, `clients.users.manage`, `clients.billing.page`.
2. **Sales CRM Conversion (M3A):** `convertSalesLeadToClient()` inserts `clients`, `client_contacts`, and `sales_client_ownership` (`source_sales_lead_id`).

## Core Milestone 3B Workflows
1. **Client Directory & Manual Onboarding:** Create/edit client (`clients`), normalize `website_domain`, manage `tags` + `client_tags`, manage `client_contacts`.
2. **Client Ownership:** View and reassign `sales_client_ownership` (`owner_id`, `manager_id`), preserving `source_sales_lead_id` when converted from Sales CRM.
3. **Client Portal Accounts & Billing:** Create/activate/deactivate `client_admin` and `client_sdr` logins in `users` (`client_id`), and maintain `client_billing_profiles`.

## Downstream Dependencies (Hand-off to M3C / M4+)
1. **Campaign Management:** `campaigns` / `campaign_details.client_id`, `generateCampaignCode($clientCode)`, and `campaigns_total` / `campaigns_live` counts.
2. **Lead Suppression:** `findClientDomainSuppressionLead()` (90-day client-level domain suppression).
3. **Revenue & Invoices:** `revenue_invoices` consumes `clients` and `client_billing_profiles`; `sales_commissions` consumes `sales_client_ownership`.
