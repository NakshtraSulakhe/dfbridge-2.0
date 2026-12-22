# Legacy DemandFlow CRM Structure & Business Logic Parity — Permanent Project Rule

**Status:** MANDATORY FOR ALL CURRENT AND FUTURE MILESTONES  
**Authoritative Legacy Sources:**
- PHP Source: `../Demandflowbridge-main`
- Legacy SQL Dump: `../u449458970_dfbridge.sql`
- Existing MySQL Database: `leads` (`mysql2/promise`, parameterized SQL, **no ORM**)

---

## 1. Mandatory 9-Step Pre-Implementation Protocol

Before implementing any page, form, table, report, dashboard, or workflow:

1. Identify the corresponding legacy PHP files in `../Demandflowbridge-main`.
2. Inspect the complete form and table implementation (field names, labels, order, required/optional, types, options, defaults, conditional logic, validation, columns, sorting, filters, pagination, row actions, exports).
3. Trace all PHP functions used (e.g., `includes/functions.php`, `includes/auth.php`).
4. Identify the corresponding MySQL tables, columns, indexes, and relationships.
5. Identify validation rules, business calculations, and permission checks (`config/access/manifest.php`).
6. Create a legacy-to-new mapping document (`Form mapping`, `Table mapping`, `Business rule mapping` tables) with any justified differences.
7. Implement the new NestJS + Next.js functionality using `@dfbridge/ui` (Neumorphism Light default / Dark optional).
8. Compare the new implementation against the legacy structure.
9. Test actual functionality, calculations, permissions, and data compatibility.

## 2. Mandatory Mapping Tables Format

Every module mapping document must include:

- **Form Mapping:** `| Legacy Field | Legacy Label | Input Type | Required | New Component | Parity |`
- **Table Mapping:** `| Legacy Column | Legacy Label | Data Source | New Column | Visibility | Parity |`
- **Business Rule Mapping:** `| Legacy Rule | Legacy PHP Function | New Implementation | Test Result |`

## 3. Acceptance Statuses

- **VERIFIED:** Legacy PHP + DB inspected, forms/tables/rules mapped, RBAC preserved, and tests passed.
- **PARTIAL:** Some functionality or mappings remain incomplete.
- **BLOCKED:** Required legacy information or external integration unavailable.
- **NOT STARTED:** Implementation not begun.

Applies to all future modules: Sales Hierarchy, Sales CRM, Prospects, Client Management, Campaign Management, Dynamic Form Builder, Campaign Allocation, Lead Entry, My Leads, Bulk Upload, Suppression, Marketing Verification, QA Management, Performance & Productivity, Incentives, Revenue, Invoicing, Reporting, Access Management, and remaining HRMS/Admin features.
