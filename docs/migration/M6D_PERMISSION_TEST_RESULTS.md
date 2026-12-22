# M6D Permission & Security Test Results

Verified via `apps/api/src/modules/leads/milestone6d.test.ts` and `@dfbridge/permissions`:

| Check | Actor | Target | Expected | Result |
|---|---|---|---|---|
| Campaign meta & template access | Assigned `agent` (`990902`) | Assigned Active campaign | Allowed (`16` headers) | PASS |
| Campaign meta & template access | Unassigned `agent` (`990903`) | Unassigned campaign | `ForbiddenException` (403) | PASS |
| Zip-slip path traversal | Assigned `agent` | ZIP with `../../evil.mp3` | `BadRequestException` (400) | PASS |
| Rejection report IDOR | Unassigned `agent` (`990903`) | Agent `990902` upload run | `ForbiddenException` (403) | PASS |
| Rejection report download | Uploader `agent` (`990902`) | Own upload run | CSV/XLSX report with formula neutralization | PASS |
