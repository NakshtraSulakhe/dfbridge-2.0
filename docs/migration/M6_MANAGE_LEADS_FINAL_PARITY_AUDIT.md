# M6 Manage Leads Final Parity Audit

**Date:** 2026-12-21  
**Legacy Reference:** `../Demandflowbridge-main/modules/leads/leads-edit.php`  
**New Implementation:** `apps/api/src/modules/leads/leads-my.service.ts` (`listManageLeads`), `apps/api/src/modules/leads/leads.controller.ts` (`GET /api/v1/leads/manage`), `apps/web/src/app/leads/page.tsx`

- **Global Management Roles (`admin`, `director`, `manager_director`, `operations_director`):** View all `23,812` leads across campaigns and clients.
- **Scoped Roles Preserved:** `client_admin`/`client_sdr` (`client_id` + assigned campaigns), `vendor_admin`/`vendor_user` (`vendor_id` + assigned campaigns), `sdr`/`operations_manager`/`agent` (`agent_id`).
- **My Leads Isolation:** `/leads/my` (`listMyLeads`) remains strictly scoped to `agent_id` / `vendor_id`.
- **Filters & Actions:** Campaign, Client Code, QA Status, Delivery Status, `DatePicker` From/To, Search, allowlisted Sorting (`ALLOWED_SORT_MAP`), Pagination, View/Edit, and Export CSV.
