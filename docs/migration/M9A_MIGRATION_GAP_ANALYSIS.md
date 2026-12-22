# M9A Migration Gap Analysis

**Date:** 2026-12-22

- All legacy PHP productivity, target, and incentive endpoints (`modules/performance/*`, `api/v1/incentives/*`, `api/v1/qa-incentives/*`) are **NOT STARTED** in 2.0.
- Recommended M9B implementation phases: (1) Productivity & Points Engine (`PerformanceModule`), (2) Targets & Incentive Slabs (`IncentivesModule`), (3) `/performance` & `/incentives` UI.
