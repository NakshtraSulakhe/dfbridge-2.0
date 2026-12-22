# Lead Permission & Security Mapping — M6 Phase 0

**Sources:** `config/access/manifest.php`, `modules/leads/{agent,my-leads,leads-edit,bulk-upload,check_duplicates,form-filler,export,leads-purge}.php`

| Permission / Route Key | Legacy Allowed Roles / Guards | Scope & IDOR Protection |
|---|---|---|
| `leads.entry` / `leads.entry.page` (`agent.php`) | Agents, Ops, Email Marketing, Form Filler, Admin | Must only submit to authorized/assigned campaigns with an assigned form |
| `leads.my` / `leads.my.page` (`my-leads.php`) | Agents, Vendor Admins, Vendor Users, Admin | View/edit own `agent_id = user.id` (or `vendor_id` for `vendor_admin`); blocks cross-agent IDOR |
| `leads.manage` / `leads.list.page` (`leads-edit.php`) | Admin, Director, Ops, Sales, QA, Email Marketing Manager | Internal management view; `canDeleteLeadForUser()` restricts deletion |
| `leads.bulk_upload` / `leads.bulk.page` (`bulk-upload.php`) | Admin, Ops, Email Marketing, Vendors (authorized) | Scoped to authorized campaigns; `vendor_id` stamped for vendor uploads |
| `leads.check_duplicates.endpoint` (`check_duplicates.php`) | `leads.entry`, `leads.manage` | Returns duplicate match summary without exposing unauthorized client PII |
| `leads.marketing` / `leads.marketing.page` (`form-filler.php`) | Email Marketing / Form Filler / Ops / Admin | Inline `form_done` & QA updates |
| `leads.export` / `leads.purge` | Privileged Admin / Director / Ops | Export & purge strictly gated |
| `clients.leads.page` / `vendors.leads.page` | `client_admin`/`client_sdr` (`client_id`); `vendor_*` (`vendor_id`) | External portals strictly isolated to own client/vendor IDs |
