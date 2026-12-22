# M6A Acceptance Matrix

| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Authorized campaign selection & status guard (`Active`/`Live`, assigned form, dynamic table) | `LeadsEntryService.listAuthorizedEntryCampaigns` / `resolveAuthorizedCampaignContext` | `milestone6a.test.ts` | VERIFIED |
| Dynamic form schema parsing, `cf[key]` aliases, `required`, `valueInAllowedOptions` | `LeadsEntryService.normalizeInputMap` / `submitLead` | `milestone6a.test.ts` | VERIFIED |
| Per-field duplicate limits & 90-day client `Delivered` domain suppression + `GET_LOCK` | `LeadsEntryService.runDuplicateAndSuppressionChecks` | `milestone6a.test.ts` | VERIFIED |
| Secure recording (`50 MB`) & field file (`15 MB`) uploads + rollback cleanup + auth download | `LeadStorageService` + `GET /api/v1/leads/files/:fileId` | `milestone6a.test.ts` | VERIFIED |
| `LD<YYYYMMDD><6HEX>` & 5-table persistence (`leads`, `form_submissions`, `leads_*`, `lead_activity`, `lead_files`) | `LeadsEntryService.submitLead` (`withTransaction`) | `milestone6a.test.ts` + DB `Delta = 0` | VERIFIED |
| `/leads/entry` Next.js page compile & typecheck | `apps/web/src/app/leads/entry/page.tsx` | `tsc --noEmit` + `next build` | VERIFIED |
| Live authenticated browser QA (Light/Dark across `320×720`–`1920×1080`) | `/leads/entry` | `M6A_FINAL_BROWSER_ACCEPTANCE.md` (`0` overflow, `0` console/API errors; live business-campaign submit intentionally skipped) | VERIFIED |
