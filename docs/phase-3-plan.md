# Phase 3 File Plan: Auth, Users, Roles/Permissions (CASL), Audit Log, API Auth

## Files to Create/Modify

### Configuration
| File | Purpose |
|------|---------|
| `apps/api/src/config/configuration.ts` | App config with validation |
| `apps/api/src/config/validation.schema.ts` | Joi validation schema |
| `apps/api/src/auth/auth.config.ts` | JWT, bcrypt, rate limit config |

### Auth Module
| File | Purpose |
|------|---------|
| `apps/api/src/auth/auth.module.ts` | Auth module |
| `apps/api/src/auth/auth.controller.ts` | Login, me, logout endpoints |
| `apps/api/src/auth/auth.service.ts` | Login logic, token generation, validation |
| `apps/api/src/auth/strategies/jwt.strategy.ts` | Passport JWT strategy |
| `apps/api/src/auth/strategies/jwt-refresh.strategy.ts` | Refresh token strategy |
| `apps/api/src/auth/guards/jwt-auth.guard.ts` | JWT auth guard |
| `apps/api/src/auth/guards/roles.guard.ts` | Roles guard (legacy) |
| `apps/api/src/auth/decorators/current-user.decorator.ts` | @CurrentUser() decorator |
| `apps/api/src/auth/decorators/public.decorator.ts` | @Public() decorator for skip auth |
| `apps/api/src/auth/dto/login.dto.ts` | Login DTO with validation |
| `apps/api/src/auth/dto/refresh.dto.ts` | Refresh token DTO |
| `apps/api/src/auth/dto/auth-response.dto.ts` | Auth response DTO |

### CASL Authorization
| File | Purpose |
|------|---------|
| `apps/api/src/casl/casl.module.ts` | CASL module |
| `apps/api/src/casl/casl-ability.factory.ts` | Ability factory from user roles/perms |
| `apps/api/src/casl/policies/` | Policy classes per resource |
| `apps/api/src/casl/guards/casl-guard.ts` | CASL guard for controller methods |
| `apps/api/src/casl/decorators/check-abilities.decorator.ts` | @CheckAbilities() decorator |

### User Module
| File | Purpose |
|------|---------|
| `apps/api/src/users/users.module.ts` | Users module |
| `apps/api/src/users/users.controller.ts` | CRUD + restore/forceDelete |
| `apps/api/src/users/users.service.ts` | User business logic |
| `apps/api/src/users/dto/create-user.dto.ts` | Create user DTO |
| `apps/api/src/users/dto/update-user.dto.ts` | Update user DTO |
| `apps/api/src/users/dto/user-response.dto.ts` | User response DTO |

### Roles & Permissions Module
| File | Purpose |
|------|---------|
| `apps/api/src/roles/roles.module.ts` | Roles module |
| `apps/api/src/roles/roles.controller.ts` | List roles |
| `apps/api/src/roles/roles.service.ts` | Roles logic |
| `apps/api/src/permissions/permissions.module.ts` | Permissions module |
| `apps/api/src/permissions/permissions.controller.ts` | List permissions |
| `apps/api/src/permissions/permissions.service.ts` | Permissions logic |

### Audit Log / Staff Activity
| File | Purpose |
|------|---------|
| `apps/api/src/activity/activity.module.ts` | Activity module |
| `apps/api/src/activity/activity.service.ts` | Log staff activity |
| `apps/api/src/activity/activity.controller.ts` | List activities (read-only) |
| `apps/api/src/activity/interceptors/activity.interceptor.ts` | Interceptor to auto-log changes |

### Middleware / Guards
| File | Purpose |
|------|---------|
| `apps/api/src/common/guards/inactive-user.guard.ts` | Block inactive users |
| `apps/api/src/common/filters/all-exceptions.filter.ts` | Global exception filter |
| `apps/api/src/common/interceptors/transform.interceptor.ts` | Response transform |

### Shared Schemas (Zod)
| File | Purpose |
|------|---------|
| `packages/shared/src/schemas/auth.ts` | Auth Zod schemas |
| `packages/shared/src/schemas/users.ts` | User Zod schemas |
| `packages/shared/src/schemas/roles.ts` | Role/Permission Zod schemas |

### Tests
| File | Purpose |
|------|---------|
| `apps/api/src/auth/auth.controller.spec.ts` | Auth controller tests |
| `apps/api/src/auth/auth.service.spec.ts` | Auth service tests |
| `apps/api/src/users/users.controller.spec.ts` | Users controller tests |
| `apps/api/src/users/users.service.spec.ts` | Users service tests |
| `apps/api/src/casl/casl-ability.factory.spec.ts` | CASL factory tests |
| `apps/api/test/auth.e2e-spec.ts` | E2E auth tests (supertest) |

---

## Implementation Details

### Auth Endpoints (API Parity)
- `POST /api/v1/auth/login` - Rate limited (10/min/IP), returns access + refresh tokens
- `GET /api/v1/me` - Returns current user with roles/permissions
- `POST /api/v1/auth/logout` - Invalidates refresh token
- `POST /api/v1/auth/refresh` - Refresh access token

### JWT Tokens
- Access token: 15 min expiry
- Refresh token: 7 days expiry, stored in DB (or hashed)
- Algorithm: HS256
- Secret from env

### Password Hashing
- bcrypt with 12 rounds (configurable)

### CASL Permissions
- Map Spatie permissions to CASL abilities
- `super_admin` = manage all
- `admin` = most permissions except user management
- `manager` = business operations
- `staff` = limited operations
- `trainer` = attendance only

### Inactive User Blocking
- Middleware/guard checks `user.status === 'ACTIVE'`
- Returns 401 if inactive

### Privilege Escalation Prevention
- User can only assign roles/permissions they themselves have
- Enforced in CASL policy + service

### Audit Log (StaffActivity)
- Auto-log on create/update/delete/restore/forceDelete for all business models
- Via interceptor or service calls
- Polymorphic: subjectType + subjectId

---

## Acceptance Criteria (Phase 3 Done When)

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes (unit + e2e)
- [ ] `pnpm build` passes
- [ ] `POST /api/v1/auth/login` works with rate limiting
- [ ] `GET /api/v1/me` returns user with roles/permissions
- [ ] `POST /api/v1/auth/logout` works
- [ ] Inactive users cannot authenticate (401)
- [ ] Rate limit: 10 requests/min/IP on login
- [ ] CASL guards protect all endpoints
- [ ] Users CRUD with role assignment (no privilege escalation)
- [ ] Roles/Permissions list endpoints work
- [ ] Audit log captures changes
- [ ] Changes committed: `feat(auth): auth, users, CASL, audit log`