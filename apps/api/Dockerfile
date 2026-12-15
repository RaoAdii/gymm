# Build stage
FROM node:20-alpine AS builder

WORKDIR /app
RUN apk add --no-cache openssl

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.4.0 --activate

# Copy package files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Install dependencies
RUN pnpm install --frozen-lockfile --filter=@gymm/api...

# Copy source
COPY . .

# Generate the platform-specific Prisma client without connecting to a database.
RUN DATABASE_URL='mysql://gymm:gymm@localhost:3306/gymm?schema=public' pnpm --filter=@gymm/api db:generate
RUN cd apps/api && node -e "const fs=require('node:fs');const path=require('node:path');const client=path.resolve(path.dirname(require.resolve('@prisma/client')),'../../.prisma/client');fs.cpSync(client,'/tmp/gymm-prisma-client',{recursive:true})"

# Build the shared workspace package copied into the runtime image.
RUN pnpm --filter=@gymm/shared build

# Build
RUN pnpm --filter=@gymm/api build

# Production stage
FROM node:20-alpine AS runner

WORKDIR /app
RUN apk add --no-cache openssl

ENV NODE_ENV=production

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.4.0 --activate

# Copy package files
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod --filter=@gymm/api...

# Copy the Prisma client generated in the Alpine build stage.
COPY --from=builder /tmp/gymm-prisma-client /tmp/gymm-prisma-client
RUN cd apps/api && node -e "const fs=require('node:fs');const path=require('node:path');const client=path.resolve(path.dirname(require.resolve('@prisma/client')),'../../.prisma/client');fs.mkdirSync(path.dirname(client),{recursive:true});fs.cpSync('/tmp/gymm-prisma-client',client,{recursive:true})"

# Copy built files
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001 -G nodejs && \
    mkdir -p /app/storage/app && \
    chown -R nestjs:nodejs /app/storage

USER nestjs

EXPOSE 3001

CMD ["node", "apps/api/dist/main.js"]