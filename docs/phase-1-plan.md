# Phase 1 File Plan: Scaffold Monorepo

## Files to Create

### Root Configuration

| File                       | Purpose                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `package.json`             | pnpm workspace root, scripts (typecheck, lint, test, build, dev) |
| `pnpm-workspace.yaml`      | Workspace packages: `apps/*`, `packages/*`                       |
| `tsconfig.base.json`       | Base TypeScript config (strict, ES2022, nodeNext)                |
| `.eslintrc.cjs`            | ESLint config (flat not yet; use legacy for compatibility)       |
| `.prettierrc`              | Prettier config                                                  |
| `.gitignore`               | Ignore node_modules, dist, .env, turbo, coverage                 |
| `.env.example`             | All required env vars for API, Web, DB, Redis, Mail              |
| `docker-compose.yml`       | MySQL 8, Redis, Mailpit (dev)                                    |
| `docker-compose.ci.yml`    | CI variant (no Mailpit UI, healthchecks)                         |
| `.github/workflows/ci.yml` | GitHub Actions: install, typecheck, lint, test, build            |
| `README.md`                | Setup, dev commands, deploy overview                             |
| `Makefile`                 | Convenience targets (optional)                                   |

### Apps: API (NestJS)

| File                                       | Purpose                                                                                                                                                                                                                                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/package.json`                    | NestJS deps: @nestjs/common, @nestjs/core, @nestjs/platform-express, @nestjs/jwt, @nestjs/passport, @nestjs/swagger, @nestjs/bullmq, @prisma/client, passport, passport-jwt, bcrypt, helmet, cors, class-validator, class-transformer, zod, @react-pdf/renderer, nodemailer, bullmq, ioredis |
| `apps/api/tsconfig.json`                   | Extends base, composite, outDir dist                                                                                                                                                                                                                                                         |
| `apps/api/tsconfig.build.json`             | Build config                                                                                                                                                                                                                                                                                 |
| `apps/api/nest-cli.json`                   | Nest CLI config                                                                                                                                                                                                                                                                              |
| `apps/api/.eslintrc.cjs`                   | API-specific ESLint                                                                                                                                                                                                                                                                          |
| `apps/api/.prettierrc`                     | API Prettier                                                                                                                                                                                                                                                                                 |
| `apps/api/src/main.ts`                     | Bootstrap: helmet, cors, global pipes, Swagger, shutdown hooks                                                                                                                                                                                                                               |
| `apps/api/src/app.module.ts`               | Root module                                                                                                                                                                                                                                                                                  |
| `apps/api/src/health/health.controller.ts` | `GET /health` endpoint                                                                                                                                                                                                                                                                       |
| `apps/api/src/health/health.module.ts`     | Health module                                                                                                                                                                                                                                                                                |
| `apps/api/prisma/schema.prisma`            | **Empty initially** (Phase 2 adds models)                                                                                                                                                                                                                                                    |
| `apps/api/.env.example`                    | API-specific env vars                                                                                                                                                                                                                                                                        |
| `apps/api/Dockerfile`                      | Multi-stage build for production                                                                                                                                                                                                                                                             |
| `apps/api/.dockerignore`                   | Ignore node_modules, dist, .git                                                                                                                                                                                                                                                              |

### Apps: Web (Next.js)

| File                           | Purpose                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `apps/web/package.json`        | Next.js 14+, React 18, Tailwind, shadcn/ui, TanStack Query/Table, React Hook Form, zod, Recharts, axios |
| `apps/web/tsconfig.json`       | Extends base, Next.js plugin                                                                            |
| `apps/web/next.config.js`      | Next config (transpile packages, images)                                                                |
| `apps/web/tailwind.config.ts`  | Tailwind config                                                                                         |
| `apps/web/postcss.config.js`   | PostCSS                                                                                                 |
| `apps/web/.eslintrc.cjs`       | Web ESLint                                                                                              |
| `apps/web/.prettierrc`         | Web Prettier                                                                                            |
| `apps/web/src/app/layout.tsx`  | Root layout                                                                                             |
| `apps/web/src/app/page.tsx`    | Landing / redirect to dashboard                                                                         |
| `apps/web/src/app/globals.css` | Tailwind imports                                                                                        |
| `apps/web/src/lib/api.ts`      | Axios instance with baseURL, interceptors                                                               |
| `apps/web/src/lib/utils.ts`    | cn() helper, etc.                                                                                       |
| `apps/web/.env.example`        | Web env vars (NEXT_PUBLIC_API_URL)                                                                      |
| `apps/web/Dockerfile`          | Multi-stage build                                                                                       |
| `apps/web/.dockerignore`       | Ignore node_modules, .next, .git                                                                        |

### Packages: Shared

| File                            | Purpose                                    |
| ------------------------------- | ------------------------------------------ |
| `packages/shared/package.json`  | zod, typescript, country-state-city        |
| `packages/shared/tsconfig.json` | Extends base, declaration, composite       |
| `packages/shared/src/index.ts`  | Barrel export                              |
| `packages/shared/src/enums/`    | Enum re-exports (mirror legacy enums)      |
| `packages/shared/src/schemas/`  | Zod schemas for API DTOs (empty initially) |
| `packages/shared/src/types/`    | Shared TypeScript types                    |

---

## Implementation Order

1. **Root configs** (package.json, pnpm-workspace.yaml, tsconfig.base.json, .eslintrc.cjs, .prettierrc, .gitignore)
2. **Docker Compose** (docker-compose.yml, docker-compose.ci.yml)
3. **GitHub Actions CI** (.github/workflows/ci.yml)
4. **Environment** (.env.example at root + per app)
5. **API scaffold** (package.json, tsconfig, nest-cli, main.ts, app.module, health)
6. **Web scaffold** (package.json, tsconfig, next.config, tailwind, app layout/page)
7. **Shared package** (package.json, tsconfig, barrel)
8. **README.md** with setup instructions
9. **Install deps** (`pnpm install`)
10. **Verify**: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` all pass
11. **Commit**: `feat(scaffold): monorepo with API, Web, Shared, Docker, CI`

---

## Acceptance Criteria (Phase 1 Done When)

- [ ] `pnpm typecheck` passes (no errors)
- [ ] `pnpm lint` passes (no errors)
- [ ] `pnpm test` passes (vitest + playwright smoke - can be empty suites)
- [ ] `pnpm build` passes (all packages build)
- [ ] `docker-compose up -d` starts MySQL, Redis, Mailpit healthy
- [ ] `GET http://localhost:3001/health` returns `{ status: "ok" }` (API)
- [ ] `GET http://localhost:3000` loads Next.js page (Web)
- [ ] `.env.example` has all required vars documented
- [ ] CI workflow runs on push/PR
- [ ] Changes committed with message `feat(scaffold): monorepo with API, Web, Shared, Docker, CI`
