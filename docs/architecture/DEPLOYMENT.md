# Deployment Architecture — DemandFlow Bridge 2.0

## 1. Container Topology (`docker-compose.yml`)

All services communicate over an isolated Docker bridge network (`internal_net`). Only **Nginx** binds to host port `127.0.0.1:8080` (fronted by TLS/HTTPS in production). Redis, NestJS API, Next.js Web, and Worker are **not** publicly exposed.

## 2. Environments

- **Development:** `docker-compose.dev.yml` runs Redis locally on `127.0.0.1:6379` while `apps/api`, `apps/worker`, and `apps/web` run via `pnpm dev:*` against local MySQL.
- **Production:** `docker-compose.yml` builds multi-stage Alpine images (`infrastructure/docker/{api,worker,web}.Dockerfile`), runs Redis with `appendonly yes` and `noeviction` (required by BullMQ), and routes traffic through `infrastructure/nginx/nginx.conf`.
