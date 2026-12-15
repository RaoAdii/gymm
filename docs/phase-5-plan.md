# Phase 5 File Plan: Members

## Files to Create/Modify

### Backend - Members Module
| File | Purpose |
|------|---------|
| `apps/api/src/members/members.module.ts` | Members module |
| `apps/api/src/members/members.controller.ts` | CRUD + restore/forceDelete + import/export endpoints |
| `apps/api/src/members/members.service.ts` | Business logic, member_code generation, deletion protection |
| `apps/api/src/members/dto/create-member.dto.ts` | Create member DTO |
| `apps/api/src/members/dto/update-member.dto.ts` | Update member DTO |
| `apps/api/src/members/dto/member-response.dto.ts` | Member response DTO |
| `apps/api/src/members/dto/member-import.dto.ts` | Member import DTO |

### CASL Policies
| File | Purpose |
|------|---------|
| `apps/api/src/casl/policies/member.policy.ts` | Member CASL policy |

### Shared Schemas
| File | Purpose |
|------|---------|
| `packages/shared/src/schemas/members.ts` | Member Zod schemas |

### Frontend - Web UI
| File | Purpose |
|------|---------|
| `apps/web/src/app/(dashboard)/members/page.tsx` | Members list page |
| `apps/web/src/app/(dashboard)/members/create/page.tsx` | Create member page |
| `apps/web/src/app/(dashboard)/members/[id]/page.tsx` | Member detail page |
| `apps/web/src/app/(dashboard)/members/[id]/edit/page.tsx` | Edit member page |
| `apps/web/src/components/members/member-table.tsx` | Members table component |
| `apps/web/src/components/members/member-form.tsx` | Member form component |
| `apps/web/src/lib/api/members.ts` | Members API client |

### Tests
| File | Purpose |
|------|---------|
| `apps/api/src/members/members.service.spec.ts` | Unit tests |
| `apps/api/src/members/members.controller.spec.ts` | Controller tests |
| `apps/api/test/members.e2e-spec.ts` | E2E tests |
| `apps/web/tests/members.test.tsx` | Web component tests |

---

## Implementation Details

### API Endpoints (API Parity)
| Method | URI | Controller | Notes |
|--------|-----|------------|-------|
| GET | `/api/v1/members` | MembersController@index | Query: q, page, per_page, sort, trashed, include, filter |
| POST | `/api/v1/members` | MembersController@store | Create member |
| GET | `/api/v1/members/:id` | MembersController@show | Single member |
| PUT | `/api/v1/members/:id` | MembersController@update | Update member |
| DELETE | `/api/v1/members/:id` | MembersController@destroy | Soft delete |
| POST | `/api/v1/members/:id/restore` | MembersController@restore | Restore soft deleted |
| DELETE | `/api/v1/members/:id/force` | MembersController@forceDelete | Force delete (protected) |
| POST | `/api/v1/members/import` | MembersController@import | Import members |
| GET | `/api/v1/members/export` | MembersController@export | Export members |

### Query Parameters (All Index Endpoints)
- `q` - global search
- `page` / `per_page` - pagination (default 15, max 100)
- `sort` - multi-sort: `field:dir,field2:dir`
- `trashed` - `only`, `with`, `without` (default `without`)
- `include` - allowlisted relations (e.g., `include=subscriptions,attendances`)
- `filter[field]` - exact match
- `filter[field][from]` / `filter[field][to]` - date range
- `filter[field][in]` - comma-separated IN list

### Allowlisted Includes
- `subscriptions`, `attendances`, `enquiry`

### Allowlisted Filters
- `name`, `email`, `phone`, `status`, `gender`, `city`, `country`, `source`, `goal`, `joinedAt`, `createdAt`

### Business Logic
- **Member code generation**: Auto-generate unique `member_code` (e.g., `MEM-0001`)
- **Soft delete cascades**: Deleting member soft-deletes subscriptions, attendances
- **Deletion protection**: Cannot force delete member if subscriptions exist
- **MemberCommunicationObserver**: Trigger welcome communication on create
- **StaffActivityObserver**: Audit log on all CRUD operations
- **Enquiry conversion**: Link enquiry to member on conversion

### Member Code Generation
- Format: `MEM-XXXX` (sequential)
- Unique constraint enforced
- Generated on create

### CASL Permissions
- `view members`, `create members`, `edit members`, `delete members`, `restore members`, `force delete members`, `import members`, `export members`

---

## Acceptance Criteria (Phase 5 Done When)

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes (unit + e2e + web)
- [ ] `pnpm build` passes
- [ ] Members CRUD works via API
- [ ] Member code auto-generation works
- [ ] Deletion protection: Cannot force delete if subscriptions exist
- [ ] Soft delete cascades work
- [ ] Import/Export endpoints work
- [ ] CASL policies enforced on all endpoints
- [ ] Web UI: List, Create, Edit, View pages for Members
- [ ] Changes committed: `feat(members): members with import/export and CASL`