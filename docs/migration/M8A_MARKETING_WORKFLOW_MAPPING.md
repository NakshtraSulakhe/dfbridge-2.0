# M8A Marketing Workflow Mapping

**Date:** 2026-12-22

1. **Lead Entry & QA:** Leads enter via M6 (`Pending`) → M7 QA (`Qualified` / `Disqualified` / `Rework Needed`).
2. **Email Marketing Verification (`email-leads.php`):** Marketing/Ops users filter by `campaign_id`, `email_status`, `search`, `date_from`, `date_to`, verify contact/company details, and update `email_status` (`Pending` → `Sent` → `Delivered` / `Opened` / `Bounced` / `Unsubscribed` / `No Response`).
3. **Client Delivery (`campaign-delivery.php` & `leads-edit.php`):** Authorized managers attach delivery files (`campaign_delivery_files`) and transition `client_delivery_status` (`Pending` → `Delivered` → `Accepted` / `Rejected`).
