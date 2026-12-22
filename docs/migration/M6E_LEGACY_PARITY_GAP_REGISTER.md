# M6E Legacy Parity Gap Register

**Date:** 2026-12-19

| ID | Area | Description | Severity | Status |
|---|---|---|---|---|
| GAP-M6E-01 | Remote Consumer E2E | No external consumer credentials or remote webhook endpoints exist in local dev | External | **BLOCKED** |
| GAP-M6E-02 | Authenticated Browser QA | `/leads/export` and `/campaigns/87` verified across 8 viewports (`320px–1920px`), Light/Dark themes, CSV export, and delivery upload/download | QA | **RESOLVED** |
| GAP-M6E-03 | Legacy dynamic table non-`AUTO_INCREMENT` `id` | Dynamic lead tables store `id` equal to core `leads.id`; webhook sync explicitly passes `dbLeadId` | High | **RESOLVED** |
| GAP-M6E-04 | `ResponseTransformInterceptor` wrapping `StreamableFile` | Global interceptor wrapped `StreamableFile` in JSON, breaking CSV/file downloads and leaking `fs.ReadStream` path; fixed to bypass `StreamableFile` and `Buffer` | Critical | **RESOLVED** |
| GAP-M6E-05 | Minor UX / a11y polish | `/campaigns/87` delivery table shows raw ISO timestamps & retains file input state after upload; minor missing `id`/`name` attributes in DevTools audit | Low | **OPEN (Non-Blocking)** |
