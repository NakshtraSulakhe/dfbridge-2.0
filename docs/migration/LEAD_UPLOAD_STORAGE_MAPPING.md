# Lead Upload & Storage Mapping (M6A)

Implemented in `apps/api/src/modules/leads/lead-storage.service.ts` (`LeadStorageService`):

| Upload Type | Legacy Helper | Max Size | Allowed Extensions | Generated Relative Path | Compensation & Security |
|---|---|---|---|---|---|
| Call Recording | `uploadRecording()` | `50 MB` (`52,428,800` bytes) | `mp3`, `wav`, `m4a`, `aac`, `ogg` | `recordings/YYYY/MM/rec_YYYYMMDD_HHMMSS_<12hex>.<ext>` | Deleted via `deleteFiles()` on DB transaction failure/rejection; served only via authenticated `GET /api/v1/leads/files/:fileId` with `X-Content-Type-Options: nosniff` |
| Dynamic Field File | `saveLeadFieldFile()` | `15 MB` (`15,728,640` bytes) | `pdf`, `doc`, `docx`, `txt`, `csv`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`, `mp3`, `wav`, `m4a` | `fields/YYYY/MM/L<leadId>_<field>_<ts>_<6hex>.<ext>` | Path-traversal guard (`resolveSafePath` verifies `UPLOAD_ROOT` prefix); no raw server paths exposed in API responses |
