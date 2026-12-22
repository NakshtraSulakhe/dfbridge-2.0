# M6F-2 Global Purge Data Integrity Report

**Date:** 2026-12-19

- **Zero Impact on Production-Like Baseline:** Global purge was **never** executed against `leads` (`23,812` rows).
- **Isolated Synthetic Schema Testing (`milestone6f2.test.ts`):** Tested against temporary MySQL schema `m6f2_syn_*` (dropped in `after()`), verifying rollback on injected failure, full purge of `leads` / `lead_activity` / `lead_files` / `form_submissions` / `leads_syn_*`, preservation of `qa_audit_logs`, `call_transcripts`, `call_qa_analysis`, `campaign_delivery_files`, and `lead_upload_runs`, and durable audit survival.
