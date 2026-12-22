# M6F-2 Global Purge Acceptance Matrix

**Date:** 2026-12-21  
**Status:** **VERIFIED** (Real global purge **NOT EXECUTED** by policy; tested on isolated `m6f2_syn_*` schema)

| # | Requirement | Evidence | Status |
|---|---|---|---|
| 1 | `leads.purge` & `leads.purge.page` RBAC | `LeadsController` + `LeadsPurgeService.assertCanPurgeLeads` + `milestone6f2.test.js` | **VERIFIED** |
| 2 | Read-only dry-run preview & `previewSnapshotHash` | `GET /api/v1/leads/purge/preview` + `milestone6f2.test.js` | **VERIFIED** |
| 3 | Mandatory `reason`, typed `DELETE ALL`, `finalConfirmed` | `globalPurgeZ` + `milestone6f2.test.js` | **VERIFIED** |
| 4 | Advisory `GET_LOCK` + drift detection (`409 Conflict`) | `LeadsPurgeService.executeGlobalPurge` | **VERIFIED** |
| 5 | Atomic transaction & rollback on failure | `milestone6f2.test.js` (`before_leads_delete`) | **VERIFIED** |
| 6 | Safe 2.0-only file cleanup (`../Demandflowbridge-main/` protected) | `LeadsPurgeService.cleanupStorageFiles` | **VERIFIED** |
| 7 | Durable audit (`lead_deletion_audit` + `dbms_audit_logs`) | `milestone6f2.test.js` | **VERIFIED** |
| 8 | `/leads/purge` UI (8 viewports, Light/Dark) | Browser QA (`d5e04089-e992-4816-ad7b-14475ec17946`) | **VERIFIED** |
