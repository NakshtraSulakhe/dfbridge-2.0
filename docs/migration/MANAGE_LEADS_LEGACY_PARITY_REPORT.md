# Manage Leads Legacy Parity Report

**Date:** 2026-12-21  
**Legacy Source:** `../Demandflowbridge-main/modules/leads/leads-edit.php`

- Preserves legacy `leads-edit.php` global management inventory for `admin`, `director`, `manager_director`, and `operations_director` while keeping `my-leads.php` (`/leads/my`) strictly scoped to `agent_id` / `vendor_id`.
- Preserves legacy filters (Campaign, Client Code, QA Status, Delivery Status, Date Range, Search), sorting, pagination, and View/Edit/Export actions.
- Uses parameterized SQL (`mysql2/promise`) and `ALLOWED_SORT_MAP` to prevent SQL injection.
