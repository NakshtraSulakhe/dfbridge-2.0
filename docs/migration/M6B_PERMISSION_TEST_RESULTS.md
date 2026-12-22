# M6B Permission & IDOR Test Results

Verified via `apps/api/src/modules/leads/milestone6b.test.ts`:

| Scenario | Actor | Target | Expected | Result |
|---|---|---|---|---|
| My Leads directory scoping | `agent` (`990701`) | Own lead vs Agent 2 lead | Sees own lead only | PASS |
| Vendor admin scoping | `vendor_admin` (`vendorId=7701`) | Vendor 7701 leads vs Agent 1 | Sees all Vendor 7701 leads only | PASS |
| Vendor user scoping | `vendor_user` (`vendorId=7701`) | Own vs other Vendor 7701 lead | Sees own `agent_id` lead only | PASS |
| Cross-vendor scoping | `vendor_admin` (`vendorId=7702`) | Vendor 7701 leads | `0` results & `403 Forbidden` on detail | PASS |
| Cross-agent IDOR (detail & file) | `agent` (`990702`) | Agent 1 lead & recording | `ForbiddenException` (403) | PASS |
| Client portal Pending block | `client_admin` | `Pending` lead | `ForbiddenException` (403) | PASS |
| Activity timeline visibility | `agent` vs `operations_manager` | `lead_activity` | Hidden for `agent`; visible for `operations_manager` | PASS |
| Status-based edit lock | `agent` (`990701`) | `Qualified` lead | `ForbiddenException` (403) | PASS |
