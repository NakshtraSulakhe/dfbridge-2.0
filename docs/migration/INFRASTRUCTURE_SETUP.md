# Infrastructure Setup — DemandFlow Bridge 2.0

## 1. Local Development

1. Copy `.env.example` to `.env` and set your local MySQL credentials (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=leads`).
2. Install dependencies and build shared packages:
   ```bash
   pnpm install --no-frozen-lockfile --config.strict-dep-builds=false
   pnpm --filter "./packages/*" build
   ```
3. Start Redis for development:
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```
4. Run the applications in separate terminals:
   ```bash
   pnpm dev:api
   pnpm dev:worker
   pnpm dev:web
   ```

## 2. Production Docker Compose

`docker-compose.yml` runs `redis`, `api`, `worker`, `web`, and `nginx` on an isolated `internal_net` bridge network:
- Only `nginx` binds to `127.0.0.1:8080` (fronted by TLS/HTTPS in production).
- Nginx routes `/api/` → `api:4000` and `/` → `web:3000`.
- MySQL is external to the compose stack so existing production data is never overwritten or reinitialized.
