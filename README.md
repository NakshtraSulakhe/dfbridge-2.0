# DemandFlow Bridge 2.0

Modernized enterprise CRM and workforce management platform built with **Next.js (App Router)**, **NestJS**, **mysql2/promise (no ORM)**, **Redis + BullMQ**, **Docker**, and **Nginx**, running alongside the legacy PHP application during incremental migration.

## Workspace Structure

- `apps/web` — Next.js App Router + Tailwind CSS + TanStack Query
- `apps/api` — NestJS REST API (`/api/v1`, Swagger `/api/docs`)
- `apps/worker` — BullMQ background worker (9 queues)
- `packages/database` — `mysql2/promise` pool, transactions, slow-query logging
- `packages/permissions` — 19 canonical roles, 67 permission keys, 125 route matchers
- `packages/shared-types` — Shared TypeScript types
- `packages/validation` — Shared Zod schemas
- `packages/ui` — Shared UI utilities
- `infrastructure/` — Dockerfiles, Nginx reverse proxy, Redis config
- `database/` — Versioned SQL migrations and seeds
- `docs/` — Milestone 0 audit, architecture specs, and migration tracker

## Local Development

```bash
cp .env.example .env
pnpm install --no-frozen-lockfile --config.strict-dep-builds=false
pnpm --filter "./packages/*" build
docker compose -f docker-compose.dev.yml up -d
pnpm dev:api
pnpm dev:worker
pnpm dev:web
```
