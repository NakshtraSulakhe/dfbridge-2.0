# M6E-2 Campaign Delivery Files & Tracking Implementation

**Date:** 2026-12-19  
**Status:** IMPLEMENTED & TESTED (API build + 3/3 integration tests PASS; browser QA pending)

## 1. Scope Implemented

### Backend (`apps/api/src/modules/campaigns/`)
- **`campaign-delivery.service.ts` (`CampaignDeliveryService`)**:
  - `listDeliveryFiles(campaignId, user)`: Queries `campaign_delivery_files` joined with `users` (`uploader_name`), checks disk existence under both `storage/campaign_delivery_files/` and legacy `Demandflowbridge-main/` (`uploads/campaign_files/...`), computes read-only `delivery_summary` (`pending`, `delivered`, `accepted`, `rejected` from `leads` for the campaign), and returns `can_upload`.
  - `uploadDeliveryFile(campaignId, file, format, notes, user, ipAddress)`: Validates extension (`csv`, `xls`, `xlsx`, `zip`, `pdf`, `json`) and 50 MB limit (`DELIVERY_MAX_BYTES`), stores sanitized file safely under `storage/campaign_delivery_files/delivery/`, inserts a row in `campaign_delivery_files`, and writes `dbms_audit_logs` (`module_source = 'm6e_delivery_files'`, `action = 'upload_delivery_file'`).
  - `downloadDeliveryFile(campaignId, fileId, user, ipAddress)`: Resolves path safely against `storageRoot` and `legacyRoot` (blocking path traversal), throws `NotFoundException` if missing, logs `download_delivery_file` to `dbms_audit_logs`, and returns stream metadata.
- **`campaigns.controller.ts` (`CampaignsController`)**:
  - `GET /api/v1/campaigns/:id/delivery-files` (`@RequirePermission('campaigns.view')`)
  - `POST /api/v1/campaigns/:id/delivery-files` (`@RequirePermission('campaigns.manage', 'campaigns.create', 'campaigns.edit')`)
  - `GET /api/v1/campaigns/:id/delivery-files/:fileId/download` (`@RequirePermission('campaigns.view')`)
- **`campaigns.module.ts`**: Registers and exports `CampaignDeliveryService`.

### Frontend (`apps/web/src/app/campaigns/[id]/page.tsx`)
- Added `Delivery Files & Tracking` section to campaign detail page:
  - Read-only `Pending`, `Delivered`, `Accepted`, `Rejected` summary badges.
  - Role-gated upload form (shown when `can_upload === true`) with Format (`CSV`, `XLSX`, `XLS`, `ZIP`, `PDF`, `JSON`), Notes, and File input.
  - Delivery file list with `file_name`, `file_type`, `format`, `uploader_name`, `uploaded_at`, `notes`, `exists_on_disk` indicator, and authenticated download link.
