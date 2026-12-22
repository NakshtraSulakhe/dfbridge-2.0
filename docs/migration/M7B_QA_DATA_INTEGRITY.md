# M7B QA Data Integrity Report

- All M7B tests executed against isolated temporary schema `m7b_syn_*` (dropped in `after()`).
- Zero modifications to live `qa_audit_logs` (`35,741`), `qa_campaign_assignments` (`0`), `qa_assignment_requests` (`1`), `qa_incentive_plans` (`7`), `call_transcripts` (`1`), `call_qa_analysis` (`1`), or `leads` (`23,812`).
