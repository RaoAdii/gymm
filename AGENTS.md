# Mission
Port the Laravel/Filament "Gymmm" gym-management app in `legacy/` to the TypeScript stack below.
Same features, business rules, permissions and API contract. UI may differ visually but must cover every screen and action.
`legacy/` is the spec. Never modify or delete it. Its Pest tests (`legacy/tests`) are the acceptance spec.

The maintained TypeScript project is branded Gymm and maintained by Aditya (RaoAdii). Preserve the upstream Gymie source in `legacy/` and its original license and attribution in `THIRD_PARTY_NOTICES.md`.

# Target stack (do not substitute; no paid services or paid tiers)
- Monorepo: pnpm workspaces. `apps/web` (Next.js, Tailwind, shadcn/ui, TanStack Table + Query, React Hook Form + zod, Recharts)
- `apps/api` (NestJS, Prisma, MySQL 8, Passport JWT, CASL, BullMQ + Redis, @nestjs/swagger, Nodemailer, @react-pdf/renderer)
- `packages/shared` (zod schemas, enums, types). `country-state-city` for world data.
- Tests: Vitest + Supertest (API), Playwright (e2e, smoke only). Lint: ESLint + Prettier. Infra: Docker Compose (MySQL, Redis, Mailpit). CI: GitHub Actions.

# Rules
1. Work only on the phase I name. Before coding, list the files you will create/change.
2. Port behavior, not syntax. Read the legacy Model, Observer, Policy, Job, Rule, Enum, Filament Resource and Pest tests for the module first.
3. Implicit Laravel behavior must become explicit code: observers, policies, validation messages, soft-delete rules ("cannot delete if related records exist"), invoice auto-numbering, scheduled status updates, enum casts.
4. No TODOs, stubs, mocks or placeholder data in finished modules. If something is ambiguous, record it in `docs/open-questions.md` and continue with the safest assumption.
5. Security requirements: hash passwords (argon2 or bcrypt); rate-limit login; helmet + explicit CORS; inactive users cannot authenticate; a user cannot assign roles/permissions they do not hold; an invoice's subscription_fee is immutable after creation and balances change only via recorded payments; every API endpoint is permission-guarded; secrets only via env; `.env.example` kept current.
6. API parity: bearer auth (`POST /api/v1/auth/login`, `GET /api/v1/me`, `POST /api/v1/auth/logout`), `q`, `page/per_page`, multi-`sort`, `trashed`, allowlisted `include`, `filter[field]`, date ranges `a..b`. Allowlists per resource mirror `legacy/app/Services/Api/Schemas`.
7. A phase is done only when: `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass; ported tests exist for every business rule in the module; changes are committed (`feat(<module>): ...`).
8. End every phase with a report: done / deviations from legacy / open questions / how I verified it.

# Phases
0. Inventory (no code): write `docs/inventory.md` listing every module, model, table, observer, policy, job, scheduled task, command, enum, rule, setting, API route and Pest test in `legacy/`. Do not assume the module list; derive it.
1. Scaffold monorepo, Docker Compose, CI, lint/test harness, health endpoint, `.env.example`.
2. Prisma schema + migration from the end state of `legacy/database/migrations`. Seed: roles/permissions, world data, demo data (port the legacy demo seeders; dev-only demo login).
3. Auth, Users, Roles/Permissions (CASL), audit log, API auth endpoints. Includes inactive-user and privilege-escalation rules.
4. Services and Plans (backend + web UI + tests), incl. deletion protection.
5. Members.
6. Subscriptions incl. status rules and the BullMQ scheduled status-update job.
7. Invoices and payments incl. numbering, balances, PDF output.
8. Enquiries and Follow-ups.
9. Settings and Analytics dashboard.
10. Remaining modules found in the inventory (e.g. expenses if present).
11. Hardening: pnpm audit, full API contract test, OpenAPI export, production Dockerfiles, README with setup and deploy steps, e2e smoke test of the main flows.
Each module phase is a vertical slice: Prisma, service, controller, CASL rules, zod schemas, web list/create/edit/view pages with nav grouping, tests.
