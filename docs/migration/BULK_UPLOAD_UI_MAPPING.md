# Bulk Upload UI Mapping (M6D)

| Legacy UI (`modules/leads/bulk-upload.php`) | Next.js (`/leads/bulk-upload`) | `@dfbridge/ui` & Layout |
|---|---|---|
| Campaign selector & field preview | `Card` ("1. Campaign & Template") + `Select` + `Badge` list | Displays 15 base fields, custom fields, and target `leads_<code` table |
| Download Template buttons | `XLSX Template` & `CSV Template` links (`Button`) | Downloads directly from `/api/v1/leads/bulk-upload/campaigns/:id/template` |
| Upload CSV/XLSX & Recording ZIP | `Card` ("2. Upload Leads & Optional Recording ZIP") | File inputs (`accept=".csv,.xlsx,.xls"` & `accept=".zip"`), idempotency key, submit button |
| Summary & Rejection link | Success/Error banner (`CheckCircle2` / `ShieldAlert`) | Displays Total / Inserted / Rejected counts & Download Rejections link |
| Import History table | `Card` ("3. Import History") + `overflow-x-auto` table | Paginated `lead_upload_runs` with CSV / XLSX rejection report buttons |
