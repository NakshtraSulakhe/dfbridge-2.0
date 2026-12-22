# M9A Campaign Points Mapping

**Date:** 2026-12-22  
**Source:** `../Demandflowbridge-main/includes/functions.php:3675-3698`

## Exact Legacy Functions
1. `normalizeProductivityCampaignType(?string $campaignType)`:
   - `'email marketing'` → `'Email Marketing'`
   - `'marketing qualified leads'` / `'mql'` / `'marketing qualified lead'` → `'Marketing Qualified Leads'`
   - `'bant'` → `'BANT'`
   - `'appointment generation'` → `'Appointment Generation'`
2. `campaignTypeMqlFactor(string $normalizedCampaignType)`:
   - `'Marketing Qualified Leads'` → `1.0`
   - `'BANT'` → `2.5`
   - `'Appointment Generation'` → `10.0`
   - `'Email Marketing'` → `10.0 / 60.0` (`0.1666667`)
3. `extraLeadBonusAmount(string $normalizedCampaignType)`:
   - `'Marketing Qualified Leads'` → `100`
   - `'BANT'` → `250`
   - `'Appointment Generation'` → `1000`
