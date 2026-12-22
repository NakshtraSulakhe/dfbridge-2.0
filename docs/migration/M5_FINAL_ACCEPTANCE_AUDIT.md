# M5 Final Acceptance Audit — Campaign Management & Dynamic Forms

**Audit Scope:** M5A (Campaign Management), M5B (Dynamic Form Builder), M5C (Form Assignment & Dynamic Lead Tables), M5D (Campaign Allocation), M5E (Dashboard & Deferred `getSalesRevenueProgress()`).

## 1. Legacy Form, Table & Workflow Parity
- **Campaign Create/Edit (`campaign-create.php` / `campaign-details.php` -> `/campaigns/create`, `/campaigns/[id]`):** Preserves `TG-<CLIENT_CODE>-<001+>` sequential code generation (`GET_LOCK` serialized), 5 exact statuses (`Draft`, `Active`, `Live`, `Pause`, `Complete`), 7 targeting criteria, custom specifications JSON, `cpl`/`cpl_currency` financial visibility restrictions, and campaign notes (`campaign_notes.user_id`).
- **Campaign Directory (`campaigns-manage.php` -> `/campaigns/list`):** Preserves status tabs, date/search filters, pagination (`perPage=25`), CPL masking, and inline status switcher.
- **Dynamic Form Builder (`forms-manage.php`, `form-edit.php` -> `/forms`):** Preserves SHA-256 `fingerprint` deduplication, snake_case `normalizeFieldKey()`, `accepted_duplicates >= 1`, Live-campaign structural lock (`409 Conflict`), and `createEditableCopy()` (`copy_nonce`).

## 2. Five-Point Live Activation Guard (`CampaignsService.assertLiveActivationReady`)
Verified on every transition to `status = 'Live'`:
1. Valid form assigned in `campaign_forms`.
2. Form `schema_json` parses and contains valid non-empty `fields`.
3. Dynamic table `leads_<campaign_code>` exists in `INFORMATION_SCHEMA.TABLES`.
4. Every normalized form field column exists in `INFORMATION_SCHEMA.COLUMNS`.
5. Assignment metadata is valid.

## 3. CPL Currency & FX Conversion (`getSalesRevenueProgress()`)
- Verified `leads.campaign_details` holds `cpl_currency = 'USD'` for all `100` existing rows.
- `SalesTargetsService.getSalesRevenueProgress()` preserves the exact legacy `allocated_usd`, `generated_usd` (`Qualified + Disqualified`), and `pending_usd` formula and applies `fx_rates.usd_inr` conversion when `cpl_currency = 'INR'`.

## 4. Verdict
All acceptance criteria pass. **M5 is VERIFIED** and **M6 Phase 0 (Lead Management Legacy Audit)** is approved to begin.
