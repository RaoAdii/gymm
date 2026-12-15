# Phase 4 File Plan: Services and Plans (Backend + Web UI + Tests)

## Files to Create/Modify

### Backend - Services Module
| File | Purpose |
|------|---------|
| `apps/api/src/services/services.module.ts` | Services module |
| `apps/api/src/services/services.controller.ts` | CRUD + restore/forceDelete endpoints |
| `apps/api/src/services/services.service.ts` | Business logic, deletion protection |
| `apps/api/src/services/dto/create-service.dto.ts` | Create service DTO |
| `apps/api/src/services/dto/update-service.dto.ts` | Update service DTO |
| `apps/api/src/services/dto/service-response.dto.ts` | Service response DTO |
| `apps/api/src/services/services.service.spec.ts` | Unit tests |
| `apps/api/src/services/services.controller.spec.ts` | Controller tests |

### Backend - Plans Module
| File | Purpose |
|------|---------|
| `apps/api/src/plans/plans.module.ts` | Plans module |
| `apps/api/src/plans/plans.controller.ts` | CRUD + restore/forceDelete endpoints |
| `apps/api/src/plans/plans.service.ts` | Business logic, deletion protection (subscriptions check) |
| `apps/api/src/plans/dto/create-plan.dto.ts` | Create plan DTO |
| `apps/api/src/plans/dto/update-plan.dto.ts` | Update plan DTO |
| `apps/api/src/plans/dto/plan-response.dto.ts` | Plan response DTO |
| `apps/api/src/plans/plans.service.spec.ts` | Unit tests |
| `apps/api/src/plans/plans.controller.spec.ts` | Controller tests |

### Shared Zod Schemas
| File | Purpose |
|------|---------|
| `packages/shared/src/schemas/services.ts` | Service Zod schemas |
| `packages/shared/src/schemas/plans.ts` | Plan Zod schemas |

### CASL Policies
| File | Purpose |
|------|---------|
| `apps/api/src/casl/policies/service.policy.ts` | Service CASL policy |
| `apps/api/src/casl/policies/plan.policy.ts` | Plan CASL policy |

### Frontend - Web UI
| File | Purpose |
|------|---------|
| `apps/web/src/app/(dashboard)/services/page.tsx` | Services list page |
| `apps/web/src/app/(dashboard)/services/create/page.tsx` | Create service page |
| `apps/web/src/app/(dashboard)/services/[id]/page.tsx` | Service detail page |
| `apps/web/src/app/(dashboard)/services/[id]/edit/page.tsx` | Edit service page |
| `apps/web/src/app/(dashboard)/plans/page.tsx` | Plans list page |
| `apps/web/src/app/(dashboard)/plans/create/page.tsx` | Create plan page |
| `apps/web/src/app/(dashboard)/plans/[id]/page.tsx` | Plan detail page |
| `apps/web/src/app/(dashboard)/plans/[id]/edit/page.tsx` | Edit plan page |
| `apps/web/src/components/services/service-table.tsx` | Services table component |
| `apps/web/src/components/services/service-form.tsx` | Service form component |
| `apps/web/src/components/plans/plan-table.tsx` | Plans table component |
| `apps/web/src/components/plans/plan-form.tsx` | Plan form component |
| `apps/web/src/lib/api/services.ts` | Services API client |
| `apps/web/src/lib/api/plans.ts` | Plans API client |

### Tests
| File | Purpose |
|------|---------|
| `apps/api/test/services.e2e-spec.ts` | E2E tests for services |
| `apps/api/test/plans.e2e-spec.ts` | E2E tests for plans |
| `apps/web/tests/services.test.tsx` | Web component tests |

---

## Implementation Details

### API Endpoints (API Parity)
| Method | URI | Controller | Notes |
|--------|-----|------------|-------|
| GET | `/api/v1/services` | ServicesController@index | Query: q, page, per_page, sort, trashed, include, filter |
| POST | `/api/v1/services` | ServicesController@store | Create service |
| GET | `/api/v1/services/:id` | ServicesController@show | Single service |
| PUT | `/api/v1/services/:id` | ServicesController@update | Update service |
| DELETE | `/api/v1/services/:id` | ServicesController@destroy | Soft delete |
| POST | `/api/v1/services/:id/restore` | ServicesController@restore | Restore soft deleted |
| DELETE | `/api/v1/services/:id/force` | ServicesController@forceDelete | Force delete (protected) |

| Method | URI | Controller | Notes |
|--------|-----|------------|-------|
| GET | `/api/v1/plans` | PlansController@index | Query params + include=service |
| POST | `/api/v1/plans` | PlansController@store | Create plan |
| GET | `/api/v1/plans/:id` | PlansController@show | Single plan |
| PUT | `/api/v1/plans/:id` | PlansController@update | Update plan |
| DELETE | `/api/v1/plans/:id` | PlansController@destroy | Soft delete |
| POST | `/api/v1/plans/:id/restore` | PlansController@restore | Restore soft deleted |
| DELETE | `/api/v1/plans/:id/force` | PlansController@forceDelete | Force delete (protected) |

### Deletion Protection Rules
- **Service**: Can delete if no plans exist (or cascade soft delete plans)
- **Plan**: **Cannot delete if subscriptions exist** (legacy: `PlanPolicy::delete` check)
- Force delete only allowed if no related records exist

### Business Logic
- Service: name (unique), description, isActive, sortOrder
- Plan: serviceId (FK), name (unique), code (unique), description, days, amount, status, sortOrder
- Status enum: ACTIVE, INACTIVE, ARCHIVED (shared)

### Query Parameters (All Index Endpoints)
- `q` - global search
- `page` / `per_page` - pagination (default 15, max 100)
- `sort` - multi-sort: `field:dir,field2:dir`
- `trashed` - `only`, `with`, `without` (default `without`)
- `include` - allowlisted relations (e.g., `include=service` for plans)
- `filter[field]` - exact match
- `filter[field][from]` / `filter[field][to]` - date range
- `filter[field][in]` - comma-separated IN list

### Allowlisted Includes
- **Services**: none (no relations to include)
- **Plans**: `service`

### Allowlisted Filters
- **Services**: `name`, `isActive`, `createdAt`
- **Plans**: `name`, `code`, `serviceId`, `status`, `amount`, `createdAt`

---

## Frontend Pages (shadcn/ui + TanStack Table)

### Services Pages
1. **List** (`/services`) - Table with name, description, status, actions
2. **Create** (`/services/create`) - Form with name, description, status, sort order
3. **View** (`/services/:id`) - Detail view with plans list
4. **Edit** (`/services/:id/edit`) - Pre-filled form

### Plans Pages
1. **List** (`/plans`) - Table with name, code, service, price, days, status, actions
2. **Create** (`/plans/create`) - Form with service select, name, code, description, price, days, status
3. **View** (`/plans/:id`) - Detail view with subscription count
4. **Edit** (`/plans/:id/edit`) - Pre-filled form

### Components
- **ServiceTable** - TanStack Table with sorting, filtering, pagination
- **ServiceForm** - React Hook Form + Zod validation
- **PlanTable** - TanStack Table with service name column
- **PlanForm** - React Hook Form + Zod validation with service select

---

## Acceptance Criteria (Phase 4 Done When)

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes (unit + e2e + web)
- [ ] `pnpm build` passes
- [ ] Services CRUD works via API
- [ ] Plans CRUD works via API
- [ ] Deletion protection: Plan cannot be deleted if subscriptions exist
- [ ] Deletion protection: Service soft-deletes plans (or blocks if plans exist)
- [ ] Query params work: q, page, sort, trashed, include, filter
- [ ] CASL policies enforced on all endpoints
- [ ] Web UI: List, Create, Edit, View pages for Services
- [ ] Web UI: List, Create, Edit, View pages for Plans
- [ ] Forms validate with Zod (shared schemas)
- [ ] Changes committed: `feat(services-plans): services and plans with UI and deletion protection`