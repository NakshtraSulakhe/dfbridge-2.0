# Campaign & Dynamic Forms Legacy Source Inventory — M5 Phase 0

## 1. Legacy PHP Pages (`../Demandflowbridge-main/modules/`)
- `campaigns/campaigns-manage.php` (815 lines) — Campaign directory, period filters (`overall`, `this_month`, `quarterly`, `date_from`/`date_to`), status tabs, bulk stats (`getCampaignLeadStatsBulk`), status transitions (`setCampaignStatus`), vendor assignments (`vendor_campaign_map`).
- `campaigns/campaign-create.php` (486 lines) — Campaign creation with `client_id` -> `code_preview` (`generateCampaignCode`), financials (`cpl`, `cpl_currency` restricted to Admin/Director), targeting criteria, custom fields, script/TAL/suppression/additional files.
- `campaigns/campaign-edit.php` — Campaign editing & file updates.
- `campaigns/campaign-details.php` (980 lines) — Campaign detail view, scoped visibility (`canManageCampaigns`, `isSDR`, `isQA`), notes (`campaign_notes` + attachments + `notifyCampaignUsers`).
- `campaigns/campaign-allocation.php` (438 lines) — Team (`team_campaigns`) and individual (`operations_campaign_assignments`) allocation (`admin`, `operations_director`, `operations_manager`).
- `campaigns/campaign-dashboard.php`, `campaign-assign-sdr.php`, `campaign-delivery.php`, `campaign-leads.php`, `campaigns-export.php`, `campaign-delete.php`, `campaign-form-options-source.php`.
- `forms/forms-manage.php` (1030 lines) — Form list, `create_form`, `assign_form` (`assignFormToCampaign()`), `copy_form`.
- `forms/form-edit.php` (448 lines) — Form schema editor with Live-campaign structural lock (`$isLiveLocked`) and `create_editable_copy`.
- `forms/get_campaign_form.php` — AJAX form schema fetcher.

## 2. Core PHP Helpers (`../Demandflowbridge-main/includes/functions.php`)
- `getCampaignById()` (`4619`), `getCampaignDetailsById()` (`11828`), `getAllCampaignsBasic()` (`12518`)
- `ensureCampaignLeadTable()` (`4951-5036`), `upsertCampaignLeadRow()` (`5038-5081`)
- `getCampaignLeadTableStats()` (`5083-5135`), `getCampaignLeadStatsBulk()` (`5137-5180`)
- `assignFormToCampaign()` (`10461-10476`), `getFormForCampaign()` (`10478-10499`), `getSelectOptionsByFormSchema()` (`10501-10537`), `getFormById()` (`10643`)
- `setCampaignStatus()` (`10696-10765`), `generateCampaignCode()` (`10864-10908`)
- `getSalesRevenueProgress()` (`7348-7419`)

## 3. Existing MySQL Tables & Verified Baseline Counts (`leads`)
- `campaigns`: **101** | `campaign_details`: **100** | `campaign_forms`: **99** | `forms`: **27** | `form_templates`: **0** | `form_submissions`: **27,433**
- `campaign_daily_targets`: **379** | `campaign_additional_files`: **11** | `campaign_delivery_files`: **49** | `campaign_notes`: **2** | `campaign_metrics`: **0** | `campaign_revenue`: **0** | `campaign_user_assignments`: **2**
- `operations_campaign_assignments`: **76** | `qa_campaign_assignments`: **0** | `team_campaigns`: **413**
- Dynamic `leads_<campaign_code>` tables: **100** tables (`37` to `66` columns each).
