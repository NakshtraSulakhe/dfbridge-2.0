# Campaign Allocation Implementation — Milestone 5D

- **Backend:** `CampaignsService.getAllocation()`, `saveAllocation()`, `saveDailyTargets()` (`apps/api/src/modules/campaigns/campaigns.service.ts`).
- **Frontend:** `/campaigns/allocation` (`apps/web/src/app/campaigns/allocation/page.tsx`).
- **Authorization:** Restricted to `admin`, `director`, `manager_director`, `operations_director`, `operations_manager` (`403 Forbidden` for `sdr`, etc.).
- **Persistence:** Transactional (`withTransaction`) replacement of `team_campaigns` (`team_id`, `campaign_id`, `assigned_by`, `assigned_at`), `operations_campaign_assignments` (`campaign_id`, `user_id`, `assigned_by`, `assigned_at`), and `campaign_daily_targets` (`target_date`, `daily_target`, `notes`, `allocated_by`).
