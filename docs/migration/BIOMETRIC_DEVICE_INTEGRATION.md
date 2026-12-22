# Biometric Device Integration — Hikvision DS-K1T343EFWX

- **Service:** `apps/biometric-connector` (runs on LAN with device reachability; never called from browser).
- **Protocol:** Hikvision ISAPI (`GET /ISAPI/System/deviceInfo`, `POST /ISAPI/AccessControl/AcsEvent?format=json`).
- **Direction Mapping:** `checkIn` / `breakIn` → `IN`; `checkOut` / `breakOut` → `OUT`; missing/ambiguous → `UNKNOWN` (never blindly alternated).
- **Credential Security:** Passwords encrypted at rest with AES-256-GCM (`biometric.crypto.ts`) and never returned in API responses.
- **Idempotency & Immutability:** Raw events stored in `hr_biometric_raw_events` (`UNIQUE (device_id, external_event_id)`). Unmapped `device_user_id` events are flagged `UNMAPPED` for HR mapping.
- **Hardware Status:** Live physical device connection is **BLOCKED** in this environment because no DS-K1T343EFWX terminal is reachable on this workstation's network.
