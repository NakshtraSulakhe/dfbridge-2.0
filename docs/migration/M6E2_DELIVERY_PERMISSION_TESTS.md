# M6E-2 Delivery Files Permission Tests

**Date:** 2026-12-19  
**Test Suite:** `apps/api/src/modules/campaigns/milestone6e2.test.ts`

## 1. Access Control Rules Verified
- **View / List / Download (`assertCanViewCampaign`)**:
  - Privileged roles (`admin`, `sales_director`, `sales_manager`, `director`, `manager_director`, `operations_director`, `operations_manager`, `qa_director`, `qa_manager`): allowed.
  - Client roles (`client_admin`, `client_sdr`): restricted strictly to campaigns where `campaign_details.client_id === user.clientId` (`ForbiddenException` otherwise).
  - Assigned operational roles: verified via `campaign_user_assignments`, `operations_campaign_assignments`, or `team_campaigns`.
- **Upload (`PRIVILEGED_DELIVERY_UPLOAD_ROLES`)**:
  - Allowed: `admin`, `sales_director`, `sales_manager`, `director`, `manager_director`, `operations_director`.
  - Denied (`ForbiddenException`): `operations_manager`, `agent`, `client_admin`, `client_sdr`, and other non-upload roles.

## 2. Automated Test Cases (`milestone6e2.test.js`)
1. `lists existing campaign_delivery_files and preserves baseline count` — **PASS**
2. `enforces upload RBAC and cross-client isolation` — **PASS**
3. `rejects disallowed extensions, supports safe upload/download, writes audit logs, and cleans up` — **PASS**
