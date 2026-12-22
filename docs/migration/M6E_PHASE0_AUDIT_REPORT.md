# M6E Phase 0 Audit Report — Lead Exports, External APIs & Delivery

**Date:** 2026-12-19  
**Status:** Phase 0 Read-Only Audit **VERIFIED** (Implementation **NOT STARTED**)

## 1. Executive Summary
All legacy export (`export.php`), inbound webhook (`api/v1/webhook_lead.php`), external REST APIs (`api/get_lead.php`, `api/get_clients.php`, `api/get_recording.php`), and delivery workflows (`campaign-delivery.php`, `client-leads.php`, `qa/action.php`) have been inspected and mapped against the live `leads` MySQL schema (`0` database or PHP modifications).

## 2. Recommended M6E Implementation Phases
1. **M6E-1 — Lead Export (`/leads/export`):**
   - Port `export.php` filters, 40 base columns, `Form - <Label>` dynamic columns, `operations_manager` 5-column restriction, UTF-8 BOM, `="value"` Excel text-forcing for employee-size ranges, chunked streaming / BullMQ `exports` queue, and audit logging.
2. **M6E-2 — Delivery Files & Client Delivery Tracking:**
   - Port `campaign-delivery.php` (`campaign_delivery_files` upload/download via `LeadStorageService` / campaign storage) and read-only delivery status tracking (`Pending` / `Delivered` / `Accepted` / `Rejected`) while leaving full QA transition workflows to M7.
3. **M6E-3 — Hardened Webhook & External APIs:**
   - Port `/api/v1/webhooks/leads` (`webhook_lead.php` upsert + dynamic table sync + `lead_activity` + fail-closed `WEBHOOK_SECRET_KEY`) and scoped authenticated external read APIs (closing `GAP-M6E-01` & `GAP-M6E-02`).

## 3. Acceptance Criteria for M6E Approval
- **M6E-1:** Exact 40-column + dynamic-column CSV parity, `operations_manager` 5-column restriction enforced server-side, `="value"` range formatting, and RBAC/IDOR tests pass.
- **M6E-2:** Delivery file upload/download RBAC and `campaign_delivery_files` integrity verified.
- **M6E-3:** Fail-closed webhook auth, dynamic table sync, and authenticated external API scoping verified (remote live caller marked `BLOCKED`).
