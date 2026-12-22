# M6E Permission & Security Mapping (Phase 0)

Mapped against the canonical RBAC model (`19` roles, `4` aliases, `67` permissions, `125` route matchers):

| Capability | Canonical Permission / Route Key | Authorized Roles | Scope & Security Rules |
|---|---|---|---|
| Lead Export (`/leads/export`) | `leads.export`, `leads.export.page` | `admin`, `director`, `manager_director`, `operations_director`, `operations_manager`, `qa_director` | `operations_manager` restricted to 5 base columns & no dynamic fields (`export.php:133`); non-privileged scoped to assigned/team campaigns; `agent`/`vendor`/`client` denied (`403`) |
| Campaign Delivery Files | `campaigns.files.page`, `campaigns.manage` | `admin`, `director`, `manager_director`, `operations_director`, `sales_director`, `sales_manager` | Read-only history for campaign viewers; upload restricted to management roles |
| Client Delivery Stage Feedback | `leads.view`, `clients.leads.page` | `admin`, `client_admin`, `client_sdr` | Strictly scoped to `user.clientId`; `Pending` leads hidden (`403`) |
| Inbound Webhook (`/api/v1/webhooks/leads`) | Secret-key / HMAC auth (`WEBHOOK_SECRET_KEY`) | External CRM / Integration | Must fail closed if `WEBHOOK_SECRET_KEY` is unset; rate-limited; no hardcoded fallback secret |
| External Lead / Recording APIs | Scoped API Key / Bearer token (New 2.0 requirement) | Authorized External Consumers | Must replace legacy unauthenticated `api/get_lead.php`, `get_clients.php`, `get_recording.php` |
