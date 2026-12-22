# M9A Daily Productivity Mapping

**Date:** 2026-12-22  
**Source:** `../Demandflowbridge-main/api/v1/incentives/lib/incentive-calculator.php:1-100`

- Resolves UTC date boundaries via `opsDateRangeUtc($date, $date)`.
- Computes `achievedPoints` via `funneltrackComputeAgentPeriodPoints($agentId, $startTs, $endTs, $cfg)`.
- Computes `qualifiedCount` and `disqualifiedCount` via `funneltrackComputeAgentQuality($agentId, $startTs, $endTs)`.
- Checks active QA escalations via `funneltrackHasActiveEscalation($agentId, $date, $date)`.
