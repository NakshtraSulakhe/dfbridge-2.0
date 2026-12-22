# M6F Permission & Security Mapping

**Sources:** `Demandflowbridge-main/config/access/manifest.php` (`26, 145`), `includes/functions.php` (`5840–5866`), `packages/permissions/src/manifest.ts` (`39, 160`)

## 1. RBAC Coverage (19 Canonical Roles, 4 Aliases, 67 Permission Keys, 125 Route Matchers)
- **Permission Key:** `leads.purge` (`Leads - Purge`)
- **Route Matcher:** `leads.purge.page` → `/^leads\/(purge|leads-purge)(?:\.php)?$/` (maps to `leads.purge`)
- **Single-Lead Delete (`canDeleteLeadForUser`):**
  - **Allowed:** `admin`, `director`, `manager_director`, `operations_director` (plus aliases normalized by `normalizeRole()`).
  - **Denied (15 other canonical roles):** `operations_manager`, `sales_director`, `sales_manager`, `sdr`, `qa_director`, `qa_manager`, `qa_agent`, `agent`, `operations_agent`, `email_marketing_manager`, `email_marketing`, `form_filler`, `client_admin`, `client_sdr`, `vendor_admin`, `vendor_user`, `hr_manager`, `finance_manager`, etc.

## 2. Security Controls & Risks
| Control | Legacy Status | 2.0 Requirement |
|---|---|---|
| CSRF protection | `hash_equals($_SESSION['csrf_token'])` | Enforce CSRF + authenticated JWT/cookie guard |
| Typed confirmation | `DELETE ALL` (global) / `DELETE` (single) | Preserve typed confirmation + server-side validation |
| Audit trail | **Missing** (no `dbms_audit_logs` entry) | **Mandatory** immutable `dbms_audit_logs` (`module_source = 'm6f_lead_purge'`) with actor, IP, reason, and deleted snapshot count |
| Reason / justification | **Missing** | Add mandatory deletion reason in 2.0 (documented enhancement) |
| Bulk / global purge guard | Immediate full-table wipe on `DELETE ALL` | Require `admin` / `leads.purge` + dry-run preview counts + optional campaign/date scoping or explicit global confirmation |
| IDOR / scope protection | `canDeleteLeadForActor()` checks role only (global scope for directors) | Keep role restriction; never allow agents, vendors, or clients to delete leads |
