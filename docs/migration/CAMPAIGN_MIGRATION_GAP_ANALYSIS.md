# Campaign Migration Gap Analysis — M5 Phase 0

| Area | Legacy State (`leads` + PHP) | Current 2.0 State | Gap / Action for M5 |
|---|---|---|---|
| **Campaign Directory & Dashboard** | `campaigns-manage.php`, `campaign-dashboard.php` (`101` campaigns) | Read-only client campaign list in `ClientsService` only | Build `CampaignsModule` (`/campaigns`, `/campaigns/list`) with period filters, status tabs, bulk stats, CPL visibility guard |
| **Campaign Create / Edit & Code Gen** | `campaign-create.php`, `campaign-edit.php`, `generateCampaignCode()` | Not implemented | Build `POST/PATCH /campaigns`, `code_preview`, criteria, custom specs JSON, file uploads |
| **Campaign Status Lifecycle** | `setCampaignStatus()` (`Draft`, `Active`, `Live`, `Pause`, `Complete`) | Not implemented | Enforce `campaign_forms` gate for `Live`, `campaigns.active` sync, pause notifications |
| **Campaign Allocation & Daily Targets** | `campaign-allocation.php` (`76` ops, `413` team, `379` daily targets) | Not implemented | Build `/campaigns/allocation` (`team_campaigns` + `operations_campaign_assignments` + `campaign_daily_targets`) |
| **Dynamic Form Builder** | `forms-manage.php`, `form-edit.php` (`27` forms, `27,433` submissions) | Not implemented | Build `FormsModule` (`/forms`) with `fingerprint` deduplication, `duplicate_check` limits, Live-campaign lock, `create_editable_copy` |
| **Form Assignment & Dynamic DDL** | `assignFormToCampaign()`, `ensureCampaignLeadTable()` (`100` `leads_*` tables) | Not implemented | Port `ensureCampaignLeadTable()` safely with advisory locking & non-destructive `ADD COLUMN TEXT NULL` |
| **Deferred Sales CPL Progress** | `getSalesRevenueProgress()` | Deferred as **PARTIAL** in M3A | Implement once `CampaignsService.getCampaignLeadStatsBulk()` is built in M5 |
