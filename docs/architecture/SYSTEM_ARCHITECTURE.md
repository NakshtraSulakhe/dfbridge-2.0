# System Architecture — DemandFlow Bridge 2.0

## 1. Overview

DemandFlow Bridge 2.0 is a modular enterprise business management platform built as a pnpm monorepo alongside the legacy PHP application.

```text
Client Browser
   │
   ▼
Nginx Reverse Proxy (127.0.0.1:8080 / HTTPS in prod)
   ├── /          ──▶ Next.js App Router (apps/web :3000)
   └── /api/      ──▶ NestJS REST API (apps/api :4000)
                         ├── MySQL Pool (mysql2/promise, NO ORM)
                         ├── Redis (Caching, Rate Limits, BullMQ)
                         └── BullMQ Worker (apps/worker)
                               └── 9 Independent Queues
```

## 2. Monorepo Packages & Applications

- `apps/web` — Next.js App Router, React, TypeScript, Tailwind CSS, TanStack Query, Lucide icons.
- `apps/api` — NestJS REST API (`/api/v1`), Swagger (`/api/docs`), Helmet, Throttler, JWT/Cookie Auth, RBAC Guards.
- `apps/worker` — Standalone BullMQ worker process handling 9 queues (`lead-imports`, `exports`, `notifications`, `reports`, `payroll`, `incentives`, `transcription`, `pdf-generation`, `reconciliation`).
- `packages/database` — Shared `mysql2/promise` pool, transaction manager, parameterized SQL helpers, slow-query monitoring, migration version tracking.
- `packages/permissions` — 19 canonical roles, 4 legacy aliases, 68 permission keys, 87 route matchers, navigation tree, and scope evaluator.
- `packages/shared-types` — Shared TypeScript interfaces (`AuthUser`, `ApiResponse`, `BullQueueName`, `CanonicalRole`).
- `packages/validation` — Shared Zod schemas.
- `packages/ui` — Shared UI utilities (`cn`).
