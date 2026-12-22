# Lead Bulk Upload Mapping — M6 Phase 0

**Source:** `../Demandflowbridge-main/modules/leads/bulk-upload.php` (`1919` lines)  
**MySQL Tables:** `lead_upload_runs` (`262` rows), `lead_upload_rejections` (`2,398` rows)

## 1. Template & Field Resolution (`$getCampaignMeta`)
- 15 standard base headers: `first_name`, `last_name`, `job_title`, `email`, `prospect_linkedin_link`, `contact_phone`, `industry`, `company_linkedin_link`, `company_name`, `company_website`, `employee_size`, `country`, `software_implementation_timeline`, `lead_comment`, `recording_file`.
- Appends visible non-file custom fields from `forms.schema_json` (skipping `$skipNorms` aliases) with `type`, `options`, and `required` flags.

## 2. Import Processing & Partial-Success Behavior
- Parses CSV/XLSX rows and optional recording ZIP archive.
- Tracks `batchCounts` across rows in the same file via `dfDuplicateIncrementBatchCounts()` alongside `baseCounts` from DB.
- **Row-level validation (partial success, NOT all-or-nothing):**
  - Valid rows are inserted into `leads`, `form_submissions`, and `leads_<campaign_code>` (`inserted_rows++`).
  - Invalid/duplicate/suppressed rows are recorded in `lead_upload_rejections` (`run_id`, `row_num`, `row_json`, `reason_json`) and increment `rejected_rows++`.
- Records run summary in `lead_upload_runs` (`token` unique 40-char, `source`, `campaign_id`, `uploaded_by`, `original_filename`, `total_rows`, `inserted_rows`, `rejected_rows`, `success_report_file`, `rejected_report_file`, `finished_at`).
- **2.0 Worker Fit:** Long-running bulk imports must be offloaded to BullMQ (`lead-imports` queue) with idempotent `token` tracking.
