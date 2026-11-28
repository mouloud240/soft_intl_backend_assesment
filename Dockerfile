# Stage 1: Build backend & generate Prisma clients
FROM node:22-alpine AS builder

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY prisma-control ./prisma-control
COPY prisma-tenant ./prisma-tenant
COPY src ./src

# Dummy URLs only needed for prisma generate if config references env
ENV CONTROL_DATABASE_URL="postgresql://user:password@localhost:5432/saas_control?schema=public"
ENV TENANT_DATABASE_URL="postgresql://user:password@localhost:5432/saas_tenant_template?schema=public"

RUN pnpm generate && pnpm build

# Stage 2: Production runtime
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma-control ./prisma-control
COPY --from=builder /app/prisma-tenant ./prisma-tenant

EXPOSE 3000

CMD ["node", "dist/src/index.js"]
