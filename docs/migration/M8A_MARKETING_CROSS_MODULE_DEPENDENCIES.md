# M8A Marketing Cross-Module Dependencies

**Date:** 2026-12-22

- **M5 (Campaigns):** Owns `campaigns`, `campaign_details`, and `getOpsVisibleCampaignIdsForUser` campaign scope.
- **M6 (Leads & Suppression):** Owns `leads`, `lead_files`, `campaign_delivery_files` (M6E-2), and 90-day `Delivered` domain suppression.
- **M7 (QA):** Owns `qa_status` (`Bounced` email status in M8 triggers `qa_status = 'Disqualified'`).
- **M9 (Revenue):** Consumes `Delivered` / `Accepted` lead counts for CPL revenue & invoicing.
