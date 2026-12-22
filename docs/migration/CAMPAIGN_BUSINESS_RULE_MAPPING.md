# Campaign Business Rule Mapping — M5 Phase 0

| Legacy Rule | PHP Function / File | Database Source | Parity Requirement |
|---|---|---|---|
| **Campaign Code generation** | `generateCampaignCode($clientCode)` (`functions.php:10864`) | `campaign_details.code`, `client_code` | Format `TG-<CLIENT_CODE>-<001+>` (3+ digit zero-padded sequential, collision-checked) |
| **Live status gate** | `setCampaignStatus()` (`functions.php:10696`) | `campaign_details.status`, `campaigns.active`, `campaign_forms` | Cannot set `status = 'Live'` unless `campaign_forms` has a row for `campaign_id` |
| **Pause notification** | `setCampaignStatus()` (`functions.php:10734`) | `notifications` | Calls `notifyCampaignUsers(..., 'campaign.status_changed')` with 30-min dedup key `camp_status_pause:<id>` |
| **Form assignment & DDL** | `assignFormToCampaign()` (`functions.php:10461`) | `campaign_forms`, `leads_<campaign_code>` | Upserts `campaign_forms` then calls `ensureCampaignLeadTable($campaignId)` |
| **Live form structural lock** | `form-edit.php:39-120` | `campaign_forms` + `campaign_details.status` | If any assigned campaign is `Live`, block adding/removing field keys or changing `type`/`visible`/`required`; offer `create_editable_copy` |
| **Lead metrics aggregation** | `getCampaignLeadTableStats()` / `getCampaignLeadStatsBulk()` (`functions.php:5083-5180`) | `leads`, `campaign_details` | Counts `total`, `pending_qa`, `approved` (`Qualified`), `rejected` (`Disqualified`), `client_delivered`, `client_accepted` within campaign `start_date`/`end_date` when `respectCampaignWindow = true` |
| **CPL visibility** | `campaign-create.php:77`, `campaigns-manage.php:15` | `campaign_details.cpl`, `cpl_currency` | Financial CPL fields restricted to `admin`, `director`, `manager_director`, `sales_director` (and `sales_manager` view) |
