# Evanto API — multi-stage image for linux/amd64 (EC2)
# Build from monorepo root:
#   docker buildx build --platform linux/amd64 --load -t evanto-api:latest .

FROM node:20-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.14.2 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/types/package.json ./packages/types/
COPY packages/utils/package.json ./packages/utils/
COPY packages/validation/package.json ./packages/validation/
COPY packages/config/package.json ./packages/config/
RUN pnpm install --frozen-lockfile

FROM deps AS runner
COPY . .
RUN pnpm --filter @venue-manager/database exec prisma generate

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Workspace packages ship as TypeScript — run API via tsx (same as local).
CMD ["pnpm", "--filter", "@venue-manager/api", "exec", "tsx", "src/server.ts"]
