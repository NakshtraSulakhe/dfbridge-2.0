# M6B Acceptance Matrix

| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Legacy 8-column My Leads directory, 6 filters, sort & pagination | `LeadsMyService.listMyLeads` + `/leads/my` | `milestone6b.test.ts` + 8-Viewport Browser QA | VERIFIED |
| Agent & Vendor (`vendor_admin` / `vendor_user`) ownership scoping | `LeadsMyService.listMyLeads` / `assertCanAccessLead` | `milestone6b.test.ts` | VERIFIED |
| Cross-agent, cross-vendor & client `Pending` IDOR rejection | `assertCanAccessLead` + `getAuthorizedLeadFile` | `milestone6b.test.ts` | VERIFIED |
| Lead detail view (`leads`, `leads_*`, `form_submissions`, `lead_files`, gated `lead_activity`) | `LeadsMyService.getLeadDetails` + `/leads/[id]` | `milestone6b.test.ts` + `next build` | VERIFIED |
| Permitted editing, status lock (`Pending`/`Rework Needed`), option validation & dynamic table sync | `LeadsMyService.updateLead` + `PATCH /leads/:id` | `milestone6b.test.ts` | VERIFIED |
| Secure file replacement, rollback cleanup & authenticated download | `LeadStorageService` + `GET /leads/files/:fileId` | `milestone6b.test.ts` | VERIFIED |
| Authenticated Light/Dark responsive UI (`320px–1920px`) | `/leads/my` & `/leads/[id]` | Browser QA (`0` overflow, `0` console errors) | VERIFIED |
| Database integrity (`0` production delta) | Isolated synthetic fixtures + `after()` cleanup | `M6B_DATA_INTEGRITY_REPORT.md` | VERIFIED |
