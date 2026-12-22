# M6E-1 Lead Export Implementation

- **Backend (`apps/api/src/modules/leads/leads-export.service.ts` & `leads.controller.ts`):**
  - `GET /api/v1/leads/export/options`: Returns permitted campaigns, agents (privileged only), statuses, and role-scoped columns.
  - `POST /api/v1/leads/export`: Exports **all** matching leads in `2,000`-row chunks (`LIMIT 2000 OFFSET ?`), UTF-8 BOM (`\uFEFF`), 40 legacy base columns + dynamic `Form - <Label>` columns, `="value"` Excel text-forcing for employee-size ranges, CSV formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), BullMQ `exports` queue + `24h` authenticated job download for large/async exports (`> 2,000` rows), and `dbms_audit_logs` (`m6e_lead_export`) audit events.
  - `GET /api/v1/leads/export/jobs/:jobId`: Streams completed async export CSV with owner/admin authorization and expiry validation.
  - **Enforced `operations_manager` Restriction:** Server-side SQL `SELECT`, metadata, and CSV serialization strictly restrict `operations_manager` to `['campaign_name', 'created_at', 'email', 'created_by_user', 'qa_status']` with zero dynamic form fields.
- **Frontend (`/leads/export` — `apps/web/src/app/leads/export/page.tsx`):**
  - Filter form, role-scoped column checkboxes, `Operations Manager: 5 Restricted Columns` badge, direct CSV download + async job download link.
