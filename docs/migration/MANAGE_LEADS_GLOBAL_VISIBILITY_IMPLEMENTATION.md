# Manage Leads Global Visibility Implementation

**Date:** 2026-12-21  
**Backend:** `apps/api/src/modules/leads/leads-my.service.ts` (`LeadsMyService.listManageLeads`), `apps/api/src/modules/leads/leads.controller.ts` (`GET /api/v1/leads/manage`)  
**Frontend:** `apps/web/src/app/leads/page.tsx` (`/leads`)

## 1. Architecture
- **Endpoint:** `GET /api/v1/leads/manage` (`@RequirePermission('leads.manage', 'leads.list.page')`).
- **Global Management Roles:** `admin`, `director`, `manager_director`, `operations_director` (without `clientId`/`vendorId`) see all leads across campaigns and clients.
- **Scoped Roles Preserved:** `client_admin`/`client_sdr` scoped to `client_id` (+ assigned campaigns for `client_sdr`), `vendor_admin`/`vendor_user` scoped to `vendor_id` (+ assigned campaigns for `vendor_user`), and other roles (`sdr`, `operations_manager`, `agent`) scoped to `agent_id = user.id`.
- **My Leads Untouched:** `/leads/my` (`listMyLeads`) remains strictly scoped to `agent_id` / `vendor_id`.
- **Filters & Sorting:** Campaign, client code, agent, vendor, QA status, delivery status, date range (`DatePicker`), search, and allowlisted sorting (`ALLOWED_SORT_MAP`).
