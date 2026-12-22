# Lead Delivery Workflow Mapping (M6E Phase 0)

Legacy PHP has **two** complementary delivery workflows (no automated outbound CRM webhook push exists):

1. **Lead-Level Delivery Status (`leads.client_delivery_status`):**
   - Values observed in MySQL: `Pending` (`8,119`), `Delivered` (`15,644`), `Accepted` (`30`), `Rejected` (`19`).
   - **QA Gate (`modules/qa/action.php`, `modules/leads/leads-edit.php`):** QA/Admin sets `client_delivery_status` to `Delivered` (typically after `qa_status = 'Qualified'`).
   - **Client Portal Visibility (`canUserAccessLead`, `client-leads.php:48–55`):** `client_admin` and `client_sdr` cannot view or tag `Pending` leads; only `Delivered` (and post-delivery `Accepted`/`Rejected`) leads are visible.
   - **Client Feedback (`client-leads.php:134–159`):** Client Admin/SDR can update stage/delivery status (`Accepted`/`Rejected`) via tag activity, logged to `lead_activity` (`qa_updated`).
   - **90-Day Suppression Side-Effect:** Once `client_delivery_status = 'Delivered'`, `findClientDomainSuppressionLead()` blocks duplicate domains for that client for 90 days.

2. **Campaign-Level Delivery Files (`modules/campaigns/campaign-delivery.php`):**
   - Manual upload of delivery packages (`.csv`, `.xls`, `.xlsx`, `.zip`, `.pdf`, `.json`) to `campaign_delivery_files` by `admin`, `sales_director`, `sales_manager`, `director`, `manager_director`, `operations_director`.
