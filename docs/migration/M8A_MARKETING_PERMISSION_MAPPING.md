# M8A Marketing Permission Mapping

**Date:** 2026-12-22

| Role | `leads.email.page` | `campaigns.files.page` | Delivery Status Update | Campaign Scope |
|---|---|---|---|---|
| `admin`, `director`, `manager_director`, `operations_director` | Allow | Allow | Allow | Global |
| `operations_manager` | Allow | Read/History | Restricted | `getOpsVisibleCampaignIdsForUser` |
| `marketing_manager`, `marketing_executive` | Allow | Read/History | Restricted | Assigned campaigns |
| `qa`, `qa_analyst`, `agent`, `vendor_*`, `client_*` | Deny | Deny | Deny | N/A |
