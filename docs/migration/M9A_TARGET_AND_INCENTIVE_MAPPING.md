# M9A Target and Incentive Mapping

**Date:** 2026-12-22  
**Source:** `../Demandflowbridge-main/api/v1/incentives/lib/incentive-calculator.php:80-100`

- Daily target: `getAgentMonthlyTarget($agentId, $year, $month)['daily_target']`.
- Base incentive: `base_amount` (default `500`) when `achievedPoints + 1e-9 >= (base_threshold_pct / 100.0) * dailyTarget` (default `base_threshold_pct = 100`).
- Additional slab incentive computed by `funneltrackComputeDailyIncentive($dailyTarget, $achievedPoints, $cfg)`.
- QA incentives configured separately in `qa_incentive_plans` (`7` rows).
