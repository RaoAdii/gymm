# Gymm

Gymm is a gym management application being built as a TypeScript port of the
Laravel and Filament Gymie application. It brings member, plan, subscription,
invoice, staff, attendance, enquiry, and operational workflows into a web app
with a REST API.

The maintained application lives in `apps/` and `packages/`. The original
Laravel project is retained in `legacy/` as the behavior and feature reference;
its source and attribution are preserved. The TypeScript port is maintained by
[RaoAdii](https://github.com/RaoAdii).

> **Project status:** Active development. Several API modules and web screens
> are implemented, but full feature parity, browser end-to-end coverage, and a
> production deployment configuration are still in progress. See
> [Phase status](#phase-status) before using this for a live gym.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [Requirements](#requirements)
- [Run locally](#run-locally)
- [Environment configuration](#environment-configuration)
- [Useful commands](#useful-commands)
- [API](#api)
- [Checks](#checks)
- [Phase status](#phase-status)
- [Deployment](#deployment)
- [Attribution and license](#attribution-and-license)

## Features

The current TypeScript implementation includes:

- JWT authentication, user and role permissions, and CASL authorization
- Gym services and plans, members, subscriptions, renewals, and invoices
- Enquiries and follow-ups, expenses, staff, attendance, and communications
- Settings and analytics endpoints
- A Next.js web interface for the implemented workflows
- Background processing with BullMQ and Redis
- API reference via Swagger in development
- Management pages for subscriptions, invoices/payments, enquiries/follow-ups,
  expenses, attendance, staff, communications, users, roles, permissions, and settings
- Member profile pages with subscription and attendance history

Feature coverage is still in progress. Some modules have API support before
their web screens and full integration flows are complete.

## Technology

| Area | Stack |
| --- | --- |
| Web | Next.js 15, React 18, Tailwind CSS, TanStack Query and Table, React Hook Form, Zod, Recharts |
| API | NestJS, Prisma, MySQL 8, Passport JWT, CASL, BullMQ, Swagger |
| Shared code | TypeScript and Zod schemas in `packages/shared` |
| Local services | Docker Compose, MySQL, Redis, Mailpit |
| Checks | ESLint, TypeScript, Vitest; Playwright scripts are available for browser tests |

## Repository layout

```text
apps/
  api/                 NestJS API and Prisma schema/migrations
  web/                 Next.js application
packages/
  shared/              Shared types and validation schemas
docs/                  Project documentation and inventory
legacy/                Original Laravel/Filament reference application
docker-compose.yml     Local MySQL, Redis, and Mailpit services
```

## Requirements

- Node.js 20 or later
- pnpm 9
- Docker with the Compose plugin

## Run locally

From the repository root, in PowerShell:

```powershell
pnpm install

if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
if (-not (Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }

pnpm docker:up
pnpm db:generate
pnpm --filter @gymm/api db:migrate:deploy
pnpm db:seed
pnpm dev
```

The API environment file must point `DATABASE_URL` at the MySQL instance
configured in the root `.env`. The defaults use `localhost` because the API and
web servers run on the host while Docker Compose runs the supporting services.

The included migration is intended for a fresh database. If you previously
initialized the same database with `pnpm db:push`, back it up and baseline its
migration history before applying migrations. Use `pnpm db:push` for local
schema iteration only.

When `ENABLE_DEMO_LOGIN=true`, the development seed creates
`superadmin@gymm.local` with password `password123`. This is for local
development only. Disable demo login and use strong, unique secrets in any
shared or production environment.

### Local URLs

| Service | Address |
| --- | --- |
| Web app | <http://localhost:3000> |
| API | <http://localhost:3001/api> |
| Swagger UI | <http://localhost:3001/api/docs> |
| API health | <http://localhost:3001/api/v1/health> |
| Mailpit | <http://localhost:8025> |

## Environment configuration

Start with `.env.example`, `apps/api/.env.example`, and
`apps/web/.env.example`. Configure the database URL, Redis connection, JWT
secrets, CORS origin, and mail settings for your environment. The checked-in
values are development defaults, not production credentials. Keep real secrets
out of Git.

## Useful commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start API and web development servers |
| `pnpm build` | Build workspace packages |
| `pnpm typecheck` | Type-check workspace packages |
| `pnpm lint` | Run workspace lint scripts |
| `pnpm test` | Run configured unit and integration tests |
| `pnpm --filter @gymm/web test:e2e` | Run the Playwright browser suite (install Chromium first) |
| `pnpm db:generate` | Generate the Prisma client |
| `pnpm --filter @gymm/api db:migrate:deploy` | Apply committed migrations |
| `pnpm db:push` | Push the Prisma schema during local development |
| `pnpm db:seed` | Seed the database |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm docker:up` / `pnpm docker:down` | Start or stop local supporting services |
| `pnpm docker:logs` | Follow supporting-service logs |

## API

The API is versioned under `/api/v1`. Swagger is available at `/api/docs` while
enabled. Core routes include:

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Authenticate and receive tokens |
| `GET` | `/api/v1/me` | Read the authenticated user |
| `POST` | `/api/v1/auth/logout` | Log out |
| `GET` | `/api/v1/health` | Health check |

Resource endpoints use pagination (`page`, `per_page`), sorting (`sort`),
filtering (`filter[field]`), relation includes (`include`), and soft-delete
selection (`trashed`) where supported. Consult Swagger for each endpoint's
current request and response schema.

## Checks

Run the workspace checks before proposing or integrating code changes:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

### Browser smoke tests

Install Playwright's Chromium browser once:

```powershell
pnpm --filter @gymm/web exec playwright install chromium
```

Start MySQL and Redis, apply migrations, seed the local database with demo login
enabled, and start both app servers with `pnpm dev`. Then run the browser suite
in another terminal:

```powershell
$env:GYMM_E2E_EMAIL = 'superadmin@gymm.local'
$env:GYMM_E2E_PASSWORD = 'password123'
pnpm --filter @gymm/web test:e2e
```

The authenticated browser tests cover sign-in, management page loading, member
profiles, expense create/delete, and staff role assignment. They write test data
to the configured database, so use a local development database. The login-page
smoke test can run without credentials; authenticated cases are skipped unless
both variables are set. Browser tests do not establish full legacy feature
parity or production readiness.

## Phase status

| Area | Current state |
| --- | --- |
| Monorepo, local infrastructure, and CI | Implemented; production deployment setup remains |
| Database schema, migration, and seed | Implemented; intended for a fresh database |
| Authentication, users, roles, and permissions | API and staff account UI implemented; role assignment is restricted to roles the acting user holds |
| Services, plans, and members | Lists and create/edit screens implemented; member detail includes subscription and attendance history |
| Subscriptions and invoices | Management pages, renewal, payments, and invoice PDF actions implemented |
| Enquiries, follow-ups, expenses, attendance, staff, and communications | Management pages use the available API workflows; some legacy-only actions remain to be ported |
| Browser end-to-end | Login, management page, member profile, expense CRUD, and role-assignment smoke flows are configured |
| Production deployment | Production compose and environment-specific operations still require deployment validation |

`legacy/` and its tests remain the reference for behavior and acceptance
criteria. Keep `docs/inventory.md` current as additional legacy behavior is
ported.

## Deployment

The repository includes Dockerfiles for the API and web app and a Compose file
for local development dependencies. A production deployment requires an
environment-specific configuration for the application, managed or secured
database and Redis, secret storage, TLS, backups, monitoring, and mail delivery.
No production Compose configuration or deployment workflow is currently
provided; review and validate those pieces for your infrastructure before
deploying.

## Attribution and license

The TypeScript port is maintained by Aditya ([RaoAdii](https://github.com/RaoAdii))
and is licensed under the MIT License in the repository-root `LICENSE`. The
`legacy/` directory contains the upstream Gymie Laravel application from
[LUBUS](https://github.com/lubusIN/gymie); its MIT license and copyright notice
are preserved in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). Keep the
applicable license and copyright notice with each part when redistributing this
combined repository.
