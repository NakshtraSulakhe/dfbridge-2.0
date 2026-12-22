# M7C Browser Acceptance Results

**Date:** 2026-12-22  
**Browser Subagent:** `db1e3503-8336-41fb-b91a-607a6caa7149`

| Route / Check | Status | Evidence |
|---|---|---|
| `/qa/audit` → `/leads/12468665` | **PASS** | `Review` link navigated cleanly; `GET /api/v1/qa/leads/12468665/transcripts` returned `200 OK` |
| Historical Recording `20330` Stream | **BLOCKED (Env Data)** | `GET /api/v1/qa/leads/12468665/recordings/20330/stream` returned `404` because `rec_20261217_132217_2186fbb6f837.wav` is absent on local disk |
| Synthetic Lead (`/leads/12468981`) Playback | **PASS** | `GET .../transcripts` -> `200`, `GET .../recordings/20486/stream` -> `206`, `<audio>` `readyState: 4`, `error: null`, `play()` & `pause()` succeeded, `0` console/API errors |
| Transcript Segment UI | **PASS** | Rendered `Agent`, `00:00 – 00:01`, `99%`, long text, and `QA Note: Synthetic QA note` cleanly |
| Light & Dark Themes + 8/8 Viewports (`scrollWidth <= clientWidth`) | **PASS** | `0px` overflow at `320x720`, `375x812`, `430x932`, `768x1024`, `1024x768`, `1366x768`, `1440x900`, `1920x1080` across Light & Dark themes |
