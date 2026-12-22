# M8A Marketing Form Mapping

**Date:** 2026-12-22

## 1. `email-leads.php` (`action = update_email_lead`)
- **Fields:** `first_name`, `last_name`, `job_title`, `email`, `linkedin_link`, `contact_phone`, `company_name`, `company_linkedin`, `industry`, `company_size`, `country`, `lead_comment`, `email_status` (`Pending`, `Sent`, `Delivered`, `Opened`, `Bounced`, `Unsubscribed`, `No Response`), `email_status_comment`.
- **Rule:** If `email_status === 'Bounced'`, automatically sets `qa_status = 'Disqualified'`, `qa_reviewed_by`, `qa_updated_at`, and `qa_comment`.

## 2. `campaign-delivery.php` (`action = upload_delivery`)
- **Fields:** `campaign_id` (required), `delivery_format` (`CSV`, `XLS`, `XLSX`, `ZIP`, `PDF`, `JSON`, `Other`), `delivery_format_other`, `notes`, `file` (`.csv,.xls,.xlsx,.zip,.pdf,.json`).
