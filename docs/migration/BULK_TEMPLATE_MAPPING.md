# Bulk Template Mapping (M6D)

Exact parity with `$baseFields`, `$skipNorms`, and `$getCampaignMeta` in `modules/leads/bulk-upload.php:26–157`:

1. **15 Base Columns (exact order):** `first_name`, `last_name`, `job_title`, `email`, `prospect_linkedin_link`, `contact_phone`, `industry`, `company_linkedin_link`, `company_name`, `company_website`, `employee_size`, `country`, `software_implementation_timeline`, `lead_comment`, `recording_file`.
2. **Schema Required Overrides:** If `forms.schema_json` defines `required` for a base field key, that flag overrides the default.
3. **Custom Fields:** Visible non-file fields not in `SKIP_NORMS` are appended in schema order.
4. **Template Rows:** Row 1 = headers; Row 2+ = `#ACCEPTED_VALUES` option lists & format hints; Final helper row = `#SAMPLE` row (`#SAMPLE`, `ROW`, `Manager`, `john.doe@example.com`, `15550123`, `Example Inc`, `United States`, `LD20260529ABC123.mp3`, plus first option for custom select fields).
