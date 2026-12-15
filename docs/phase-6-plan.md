# Phase 6 File Plan: Subscriptions

## Files to Create/Modify

### Backend - Subscriptions Module
| File | Purpose |
|------|---------|
| `apps/api/src/subscriptions/subscriptions.module.ts` | Subscriptions module |
| `apps/api/src/subscriptions/subscriptions.controller.ts` | CRUD + restore/forceDelete + renew endpoints |
| `apps/api/src/subscriptions/subscriptions.service.ts` | Business logic, status rules, BullMQ job integration |
| `apps/api/src/subscriptions/dto/create-subscription.dto.ts` | Create subscription DTO |
| `apps/api/src/subscriptions/dto/update-subscription.dto.ts` | Update subscription DTO |
| `apps/api/src/subscriptions/dto/renew-subscription.dto.ts` | Renew subscription DTO |
| `apps/api/src/subscriptions/dto/subscription-response.dto.ts` | Subscription response DTO |

### CASL Policies
| File | Purpose |
|------|---------|
| `apps/api/src/casl/policies/subscription.policy.ts` | Subscription CASL policy |

### Shared Schemas
| File | Purpose |
|------|---------|
| `packages/shared/src/schemas/subscriptions.ts` | Subscription Zod schemas |

### BullMQ Job (Critical)
| File | Purpose |
|------|---------|
| `apps/api/src/subscriptions/jobs/mark-subscriptions-status.job.ts` | Daily job to update subscription statuses |
| `apps/api/src/subscriptions/subscriptions.processor.ts` | BullMQ processor for subscription status updates |
| `apps/api/src/subscriptions/subscriptions.queue.ts` | Queue configuration |

### Frontend - Web UI
| File | Purpose |
|------|---------|
| `apps/web/src/app/(dashboard)/subscriptions/page.tsx` | Subscriptions list page |
| `apps/web/src/app/(dashboard)/subscriptions/create/page.tsx` | Create subscription page |
| `apps/web/src/app/(dashboard)/subscriptions/[id]/page.tsx` | Subscription detail page |
| `apps/web/src/app/(dashboard)/subscriptions/[id]/edit/page.tsx` | Edit subscription page |
| `apps/web/src/components/subscriptions/subscription-table.tsx` | Subscriptions table component |
| `apps/web/src/components/subscriptions/subscription-form.tsx` | Subscription form component |
| `apps/web/src/components/subscriptions/subscription-renewal-form.tsx` | Renewal form component |
| `apps/web/src/lib/api/subscriptions.ts` | Subscriptions API client |

### Tests
| File | Purpose |
|------|---------|
| `apps/api/src/subscriptions/subscriptions.service.spec.ts` | Unit tests |
| `apps/api/src/subscriptions/subscriptions.controller.spec.ts` | Controller tests |
| `apps/api/test/subscriptions.e2e-spec.ts` | E2E tests |
| `apps/web/tests/subscriptions.test.tsx` | Web component tests |

---

## Implementation Details

### API Endpoints (API Parity)
| Method | URI | Controller | Notes |
|--------|-----|------------|-------|
| GET | `/api/v1/subscriptions` | SubscriptionsController@index | Query: q, page, per_page, sort, trashed, include, filter |
| POST | `/api/v1/subscriptions` | SubscriptionsController@store | Create subscription |
| GET | `/api/v1/subscriptions/:id` | SubscriptionsController@show | Single subscription |
| PUT | `/api/v1/subscriptions/:id` | SubscriptionsController@update | Update subscription |
| DELETE | `/api/v1/subscriptions/:id` | SubscriptionsController@destroy | Soft delete |
| POST | `/api/v1/subscriptions/:id/restore` | SubscriptionsController@restore | Restore soft deleted |
| DELETE | `/api/v1/subscriptions/:id/force` | SubscriptionsController@forceDelete | Force delete (protected) |
| POST | `/api/v1/subscriptions/:id/renew` | SubscriptionsController@renew | Renew subscription |

### Query Parameters (All Index Endpoints)
- `q` - global search
- `page` / `per_page` - pagination (default 15, max 100)
- `sort` - multi-sort: `field:dir,field2:dir`
- `trashed` - `only`, `with`, `without` (default `without`)
- `include` - allowlisted relations (e.g., `include=member,plan,invoices`)
- `filter[field]` - exact match
- `filter[field][from]` / `filter[field][to]` - date range
- `filter[field][in]` - comma-separated IN list

### Allowlisted Includes
- `member`, `plan`, `invoices`

### Allowlisted Filters
- `memberId`, `planId`, `status`, `startDate`, `endDate`, `autoRenew`, `createdAt`

### Status Rules (Critical Business Logic)
| Current Status | Condition | New Status |
|----------------|-----------|------------|
| `upcoming` | `startDate <= today` | `ongoing` |
| `ongoing` | `endDate < today` | `expired` |
| `ongoing` | `endDate - today <= 7 days` | `expiring` |
| `ongoing` | Manual cancel | `cancelled` |
| `expiring` | `endDate < today` | `expired` |
| `expired` | Renewal | `renewed` |
| `cancelled` | Renewal | `renewed` |

### BullMQ Job (Critical - Daily)
- **Schedule**: Daily at midnight (configurable)
- **Action**: Update all subscription statuses based on date rules
- **Queue**: `subscriptions` (or `subscriptions-status`)
- **Retry**: 3 attempts with exponential backoff
- **Monitoring**: Log success/failure counts

### Renewal Logic
- Creates new subscription linked via `renewedFromSubscriptionId`
- Copies plan, adjusts dates: `startDate = old.endDate + 1 day`, `endDate = startDate + plan.days`
- Generates invoice for new subscription
- Updates old subscription status to `renewed`

### Deletion Protection
- Cannot force delete subscription if invoices exist
- Soft delete cascades to invoices (or blocks if invoices exist - per legacy policy)

---

## Acceptance Criteria (Phase 6 Done When)

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes (unit + e2e + web)
- [ ] `pnpm build` passes
- [ ] Subscriptions CRUD works via API
- [ ] Status rules: `upcoming` → `ongoing` → `expiring` → `expired` transitions work
- [ ] BullMQ job runs daily and updates statuses correctly
- [ ] Renewal creates new subscription linked to old, generates invoice
- [ ] Deletion protection: Cannot force delete if invoices exist
- [ ] CASL policies enforced on all endpoints
- [ ] Web UI: List, Create, Edit, View, Renew pages for Subscriptions
- [ ] Changes committed: `feat(subscriptions): subscriptions with status rules, BullMQ job, renewal`