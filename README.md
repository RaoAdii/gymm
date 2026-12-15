# Gymm - Gym Management System

TypeScript port of the Laravel/Filament "Gymm" application.

Maintained by RaoAdii. The upstream Laravel source and its original license and attribution are preserved in `legacy/` and `LICENSE`.

## Tech Stack

- **Monorepo**: pnpm workspaces
- **API**: NestJS + Prisma + MySQL 8 + Passport JWT + CASL + BullMQ/Redis + Swagger
- **Web**: Next.js 14 + Tailwind CSS + shadcn/ui + TanStack Query/Table + React Hook Form + Zod + Recharts
- **Shared**: Zod schemas, enums, types (country-state-city for world data)
- **Tests**: Vitest + Supertest (API), Playwright (e2e smoke)
- **Infra**: Docker Compose (MySQL, Redis, Mailpit), GitHub Actions CI

## Project Structure

```
gymm/
├── apps/
│   ├── api/          # NestJS backend
│   └── web/          # Next.js frontend
├── packages/
│   └── shared/       # Shared types, schemas, enums
├── docs/             # Documentation
├── docker-compose.yml
├── docker-compose.ci.yml
└── package.json      # Root workspace config
```

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker & Docker Compose

### Development Setup

```bash
# 1. Clone and install dependencies
git clone <repo-url>
cd gymm
pnpm install

# 2. Start infrastructure (MySQL, Redis, Mailpit)
pnpm docker:up

# 3. Copy environment files
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Generate Prisma client & run migrations (Phase 2+)
# pnpm db:generate
# pnpm db:migrate

# 5. Start development servers
pnpm dev
```

### Access Points

| Service | URL |
|---------|-----|
| Web App | http://localhost:3000 |
| API | http://localhost:3001/api |
| Swagger Docs | http://localhost:3001/api/docs |
| Mailpit UI | http://localhost:8025 |
| Health Check | http://localhost:3001/api/health |

### Available Scripts

```bash
# Root commands
pnpm dev              # Start both web & api in dev mode
pnpm build            # Build all packages
pnpm typecheck        # Type-check all packages
pnpm lint             # Lint all packages
pnpm test             # Run all tests
pnpm format           # Format code with Prettier

# Database (API only)
pnpm db:generate      # Generate Prisma client
pnpm db:push          # Push schema to DB (dev)
pnpm db:migrate       # Run migrations
pnpm db:seed          # Seed database
pnpm db:studio        # Open Prisma Studio

# Docker
pnpm docker:up        # Start infrastructure
pnpm docker:down      # Stop infrastructure
pnpm docker:logs      # View logs
```

## Environment Variables

See `.env.example` for all required variables. Key ones:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | MySQL connection string for Prisma |
| `JWT_SECRET` | Secret for access tokens (min 32 chars) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (min 32 chars) |
| `MAIL_HOST/PORT` | SMTP settings (Mailpit for dev) |
| `REDIS_HOST/PORT` | Redis for BullMQ queues |
| `CORS_ORIGIN` | Allowed origin for web app |

## API Documentation

When running locally, Swagger UI is available at `/api/docs`.

Key endpoints:
- `POST /api/v1/auth/login` - Login
- `GET /api/v1/me` - Current user
- `POST /api/v1/auth/logout` - Logout
- `GET /api/v1/health` - Health check

All API endpoints follow standard REST conventions with:
- Pagination: `page`, `per_page`
- Sorting: `sort=field:asc,field2:desc`
- Filtering: `filter[field]=value`, `filter[field][from]=date`, `filter[field][to]=date`
- Trashed: `trashed=with|only|without`
- Includes: `include=relation1,relation2`

## Testing

```bash
# Unit & integration tests
pnpm test

# Watch mode
pnpm test:watch

# E2E tests (Playwright)
pnpm test:e2e
```

## CI/CD

GitHub Actions workflow (`.github/workflows/ci.yml`) runs on every push/PR:
1. Lint & Typecheck
2. Tests (with MySQL, Redis, Mailpit services)
3. Build all packages
4. Docker build (main branch only)

## Deployment

### Production Docker Images

```bash
# Build images
docker build -t gymm/api:latest ./apps/api
docker build -t gymm/web:latest ./apps/web

# Run with docker-compose.prod.yml (create based on docker-compose.yml)
docker-compose -f docker-compose.prod.yml up -d
```

### Environment-Specific Configs

- **Development**: `docker-compose.yml` + `.env`
- **CI**: `docker-compose.ci.yml` + GitHub Actions env
- **Production**: Create `docker-compose.prod.yml` with:
  - External managed MySQL/Redis
  - Proper secrets management
  - Reverse proxy (nginx/Traefik)
  - SSL certificates
  - Health checks & restart policies

## Phase Progress

| Phase | Status | Description |
|-------|--------|-------------|
| 0 | ✅ | Inventory - `docs/inventory.md` |
| 1 | 🔄 | Scaffold monorepo, Docker, CI, health endpoint |
| 2 | ⏳ | Prisma schema + migrations + seeds |
| 3 | ⏳ | Auth, Users, Roles/Permissions (CASL) |
| 4 | ⏳ | Services & Plans |
| 5 | ⏳ | Members |
| 6 | ⏳ | Subscriptions + BullMQ job |
| 7 | ⏳ | Invoices & Payments + PDF |
| 8 | ⏳ | Enquiries & Follow-ups |
| 9 | ⏳ | Settings & Analytics |
| 10 | ⏳ | Remaining modules |
| 11 | ⏳ | Hardening & production readiness |

## Contributing

1. Follow the phase order strictly
2. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` before committing
3. Commit message format: `feat(<module>): <description>`
4. Update `docs/inventory.md` if discovering new legacy features

## License

MIT