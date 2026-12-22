FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm install --no-frozen-lockfile
ENV NEXT_OUTPUT_STANDALONE=true
RUN pnpm --filter @dfbridge/shared-types build \
 && pnpm --filter @dfbridge/permissions build \
 && pnpm --filter @dfbridge/validation build \
 && pnpm --filter @dfbridge/ui build \
 && pnpm --filter @dfbridge/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=base /app/apps/web/.next/standalone ./
COPY --from=base /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
