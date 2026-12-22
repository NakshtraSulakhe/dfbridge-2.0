# M8B Build and Regression Results

**Date:** 2026-12-22

| Check | Result | Exit Code |
|---|---|---|
| `pnpm --filter @dfbridge/api build` (`nest build`) | **PASS** | `0` |
| `pnpm --filter @dfbridge/web exec tsc --noEmit` | **PASS** | `0` |
| `pnpm --filter @dfbridge/web build` (`next build`, `50/50` pages) | **PASS** | `0` |
| `milestone8b.test.js` (`3/3`) | **PASS** | `0` |
| `M7B–M7D.2` (`8/8`) | **PASS** | `0` |
| `@dfbridge/permissions` (`6/6`) | **PASS** | `0` |
