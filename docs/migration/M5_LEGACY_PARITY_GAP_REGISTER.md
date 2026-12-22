# M5 Legacy Parity Gap Register

| Item | Legacy PHP Behavior | 2.0 Implementation | Classification | Impact / Disposition |
|---|---|---|---|---|
| **Script / TAL / Suppression Binary File Uploads** | `saveCampaignFiles()` writes multipart files to local disk paths (`script_path`, `tal_path`, `suppression_path`, `campaign_additional_files`) | Schema columns & `campaign_additional_files` read/display preserved; multipart binary upload endpoint deferred until unified Object/File Storage adapter | **Minor Non-Blocking Gap (Tracked)** | Core campaign lifecycle, form assignment, allocation, and CPL metrics operate without blocking |
| **Campaign CSV Export (`campaigns-export.php`)** | Streams CSV from `campaigns-manage.php` filters | JSON listing + pagination implemented on `/campaigns/list` | **Minor Non-Blocking Gap (Tracked)** | Can be added as a thin CSV serializer over `CampaignsService.listCampaigns()` |
| **Pause Notification Dispatch (`notifyCampaignUsers`)** | Sends in-app toast notification on `Pause` | Status & `campaigns.active` updated transactionally; notification queue integration deferred to `NotificationsModule` (M10) | **Dependency-Tracked (M10)** | Status transition & audit columns fully preserved |
