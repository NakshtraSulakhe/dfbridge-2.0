# Manage Leads Role Scope Matrix

**Date:** 2026-12-21

| Role | Manage Leads (`/leads`) Scope | My Leads (`/leads/my`) Scope |
|---|---|---|
| `admin` | Global (all leads across campaigns & clients) | Global |
| `director` | Global (all leads across campaigns & clients) | Own `agent_id` |
| `manager_director` | Global (all leads across campaigns & clients) | Own `agent_id` |
| `operations_director` | Global (all leads across campaigns & clients) | Own `agent_id` |
| `operations_manager` | Own `agent_id` (unless explicitly assigned) | Own `agent_id` |
| `sdr` / `agent` | Own `agent_id` | Own `agent_id` |
| `client_admin` | Own `client_id` | Blocked |
| `client_sdr` | Own `client_id` + `campaign_user_assignments` | Blocked |
| `vendor_admin` | Own `vendor_id` | Own `vendor_id` |
| `vendor_user` | Own `vendor_id` + `campaign_user_assignments` | Own `agent_id` |
