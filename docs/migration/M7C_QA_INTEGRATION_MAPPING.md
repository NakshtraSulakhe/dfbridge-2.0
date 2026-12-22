# M7C QA Integration Mapping

**Date:** 2026-12-22

## Navigation & UI Integration
- **Queue:** `/qa/audit` -> `Review` link navigates to `/leads/[id]`.
- **Lead Review (`/leads/[id]`):**
  - Integrates **Recording Playback & Transcript Review** panel using `@dfbridge/ui` (`Card`, `Badge`, `Button`, `Input`, `Textarea`, `Select`).
  - Displays recording metadata (filename, uploaded_at, audio format), HTML5 `<audio controls preload="metadata">` streaming from `/api/v1/qa/leads/:leadId/recordings/:recordingId/stream`.
  - Displays `call_transcripts` segments with speaker badge, `[start_sec - end_sec]` timestamp, confidence, transcript text, and inline QA comment editor.
  - Displays manual segment creation form for authorized QA/Admin users.
  - Handles missing/inaccessible recordings gracefully without console errors.
