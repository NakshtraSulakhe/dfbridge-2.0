# M6F-2 Global Purge Security Audit

**Date:** 2026-12-19

| Control | Implementation | Status |
|---|---|---|
| Permission gate | `leads.purge` & `leads.purge.page` + `canPurgeLeads()` (`clientId`/`vendorId` blocked) | **VERIFIED** |
| Server-side count & drift check | `previewSnapshotHash` SHA-256 re-verified under `GET_LOCK` | **VERIFIED** |
| Dynamic table identifier safety | `assertSafeIdentifier(tableName, 'table')` + `INFORMATION_SCHEMA.TABLES` | **VERIFIED** |
| Legacy PHP file protection | `uploads/` & `Demandflowbridge-main` paths skipped; symlink/traversal blocked | **VERIFIED** |
| Durable audit survival | `lead_deletion_audit` + `dbms_audit_logs` external to wiped tables | **VERIFIED** |
