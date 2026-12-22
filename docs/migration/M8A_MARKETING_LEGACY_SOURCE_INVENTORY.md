# M8A Marketing Legacy Source Inventory

**Date:** 2026-12-22  
**Milestone:** M8A — Marketing Operations & Delivery Verification (Read-Only Audit)

## Inspected Legacy PHP Files
1. `../Demandflowbridge-main/modules/leads/email-leads.php` (711 lines): Email Marketing lead verification & `email_status` management (`leads.email.page`, `getOpsVisibleCampaignIdsForUser`).
2. `../Demandflowbridge-main/modules/dashboard/email-marketing-dashboard.php` (18,403 bytes): Email Marketing KPIs & campaign breakdown.
3. `../Demandflowbridge-main/modules/campaigns/campaign-delivery.php` (142 lines): Campaign delivery file upload & history (`campaigns.files.page`, `saveCampaignDelivery`, `getDeliveryFilesByCampaign`).
4. `../Demandflowbridge-main/modules/leads/leads-edit.php`: `client_delivery_status` (`Pending`, `Delivered`, `Accepted`, `Rejected`) & `qa_status` management.
