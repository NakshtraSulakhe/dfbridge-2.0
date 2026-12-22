# Campaign Workflow & Dependency Map — M5 Phase 0

## Upstream Dependencies
- **M4 (Clients):** `clients.id`, `clients.client_code` -> `generateCampaignCode($clientCode)` & `crmCampaignDisplayName()`.
- **M2A (HRMS & Teams):** `teams` (`team_campaigns`), `users` (`operations_campaign_assignments`, `campaign_user_assignments`).

## Core M5 Workflows
1. **Campaign Creation:** `campaigns` + `campaign_details` (`status = 'Draft'`, `code = 'TG-<CLIENT>-<NNN>'`).
2. **Dynamic Form Creation & Assignment:** `forms` (`schema_json`, `fingerprint`) -> `assignFormToCampaign()` -> `campaign_forms` + `ensureCampaignLeadTable()` creates/alters `leads_<campaign_code>`.
3. **Allocation:** `team_campaigns` + `operations_campaign_assignments` + `campaign_daily_targets`.
4. **Activation:** `setCampaignStatus($id, 'Live')` validates `campaign_forms` exists and sets `campaigns.active = 1`.

## Downstream Dependencies (M6–M9)
- **M6 (Lead Management):** `leads`, `form_submissions`, `leads_<campaign_code>` (`upsertCampaignLeadRow()`).
- **M7 (QA):** `qa_campaign_assignments`, `qa_status` updates synced back to `leads_<code`.
- **M8 (Performance):** `campaign_type` point weights (`Email Marketing: 0.25`, `MQL: 1`, `HQL/Callback: 2`, `BANT: 3`, `Appointment Generation: 5`).
- **M9 (Revenue) & M3 Deferred CPL:** `getSalesRevenueProgress()` consumes `campaign_details` (`cpl`, `total_leads`, `client_id`) + `getCampaignLeadTableStats()`.
