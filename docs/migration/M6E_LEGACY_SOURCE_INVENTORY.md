# M6E Legacy Source Inventory (Phase 0)

| Category | Legacy PHP File | Key Functions / Purpose | Lines |
|---|---|---|---|
| Lead Export | `modules/leads/export.php` | Full/QA/Ops-Manager CSV export, `getLeads()`, `deriveLeadDisplayFieldsFromSubmission()` | 1–795 |
| Lead Export Triggers | `modules/leads/leads-edit.php`, `modules/leads/form-filler.php`, `modules/dashboard/qa-dashboard.php` | Posts active filters to `export.php` | — |
| Inbound Webhook | `api/v1/webhook_lead.php` | Single/batch JSON lead upsert into `leads` (`ON DUPLICATE KEY UPDATE`) | 1–271 |
| External Lead REST API | `api/get_lead.php`, `api/get_leads.php`, `api/v1/lead.php` | Single lead & client leads JSON lookup with dynamic fields & recording URLs | 1–649 |
| External Client API | `api/get_clients.php`, `api/get_client_campaigns.php`, `api/v1/clients.php` | Client & campaign summary JSON lookup | 1–349 |
| Recording Stream API | `api/get_recording.php` | Unauthenticated HTTP Range audio streaming from `uploads/` | 1–163 |
| Campaign Delivery Files | `modules/campaigns/campaign-delivery.php` | `saveCampaignDelivery()`, `getDeliveryFilesByCampaign()` (`campaign_delivery_files`) | 1–142 |
| Client Delivery Handoff | `modules/clients/client-leads.php`, `modules/qa/action.php` | `client_delivery_status` transitions (`Pending` → `Delivered` → `Accepted` / `Rejected`) | 1–160 |
