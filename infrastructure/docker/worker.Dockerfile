FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @dfbridge/shared-types build \
 && pnpm --filter @dfbridge/database build \
 && pnpm --filter @dfbridge/worker build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/packages ./packages
COPY --from=base /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=base /app/apps/worker/dist ./apps/worker/dist
COPY --from=base /app/apps/worker/node_modules ./apps/worker/node_modules

CMD ["node", "apps/worker/dist/main.js"]
