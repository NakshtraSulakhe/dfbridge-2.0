# Client Business Rule Mapping — Milestone 3B Phase 0

| Legacy Rule | PHP Function / File | Database Source | Planned 2.0 Implementation |
|---|---|---|---|
| **Client Code generation** | `generateClientCode()` (`functions.php:7813`) | `clients.client_code` | Reuse `DFB-<3_ALPHA>-<4_DIGIT>` uniqueness logic shared with M3A `ConversionService` |
| **Duplicate client check** | `findDuplicateClientsByNameOrDomain()` (`functions.php:7783`) | `clients` (`LOWER(name)` or `website_domain`) | Check on manual client creation & update |
| **Domain normalization** | `extractDomain()` (`clients.php:140`) | `clients.website` -> `clients.website_domain` | Reuse `extractDomain()` from `sales.constants.ts` / shared util |
| **Tag synchronization** | `clients.php:156-181` | `tags`, `client_tags` | Split comma/newline tags, `INSERT IGNORE` into `tags`, replace `client_tags` inside transaction |
| **Client ownership tracking** | `upsertSalesClientOwnership()`, `getSalesOwnerForClient()` | `sales_client_ownership` (`client_id`, `owner_id`, `manager_id`, `source_sales_lead_id`) | Preserve ownership attribution and support authorized owner/manager reassignment |
| **Client SDR campaign sync** | `syncClientUserCampaignAssignments()` (`functions.php:11319`) | `users` (`role = 'client_sdr'`), `campaign_user_assignments`, `campaign_details` | Auto-sync client SDR user to client's campaigns when created/listed |
| **Billing profile upsert** | `getClientBillingProfile()`, `upsertClientBillingProfile()` (`functions.php:11399-11410`) | `client_billing_profiles` | Read-only for `client_sdr`; editable by `admin` & `client_admin` |
| **Campaign name / confidentiality** | `crmCampaignDisplayName()`, `crmCampaignNameOnly()`, `crmCampaignNameWithClientCode()` (`functions.php:4832-4903`) | `clients.client_code`, `campaigns.name` | Use `client_code` masking conventions for downstream Campaign/QA/Agent views |
