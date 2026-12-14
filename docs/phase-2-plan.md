# Phase 2 File Plan: Prisma Schema + Migrations + Seeds

## Files to Create/Modify

### Prisma Schema
| File | Purpose |
|------|---------|
| `apps/api/prisma/schema.prisma` | Complete Prisma schema with all 22 models, enums, relations, indexes |

### Seed Files
| File | Purpose |
|------|---------|
| `apps/api/prisma/seed.ts` | Main seed entry point |
| `apps/api/prisma/seeds/roles-permissions.seed.ts` | Roles & permissions (Spatie equivalent) |
| `apps/api/prisma/seeds/world.seed.ts` | Countries, states, cities from `country-state-city` package |
| `apps/api/prisma/seeds/users.seed.ts` | Admin + demo users per role |
| `apps/api/prisma/seeds/services.seed.ts` | Demo services (Gym, Personal Training, Yoga, etc.) |
| `apps/api/prisma/seeds/plans.seed.ts` | Plans per service with pricing/billing cycles |
| `apps/api/prisma/seeds/members.seed.ts` | Demo members with varied statuses |
| `apps/api/prisma/seeds/subscriptions.seed.ts` | Member–plan bindings, mixed statuses |
| `apps/api/prisma/seeds/invoices.seed.ts` | Invoices with payments, overdue, paid |
| `apps/api/prisma/seeds/invoice-transactions.seed.ts` | Payment records |
| `apps/api/prisma/seeds/enquiries.seed.ts` | Pipeline demo data |
| `apps/api/prisma/seeds/follow-ups.seed.ts` | Follow-ups for enquiries |
| `apps/api/prisma/seeds/expenses.seed.ts` | Expense categories, payment methods |
| `apps/api/prisma/seeds/attendance.seed.ts` | Member check-ins |
| `apps/api/prisma/seeds/staff-attendance.seed.ts` | Staff check-ins |
| `apps/api/prisma/seeds/staff-leaves.seed.ts` | Staff leaves |
| `apps/api/prisma/seeds/dashboard-demo.seed.ts` | Widget demo data |
| `apps/api/prisma/seeds/communication-templates.seed.ts` | All CommunicationTemplateKey templates |

### Configuration
| File | Purpose |
|------|---------|
| `apps/api/src/config/configuration.ts` | App configuration with validation |
| `apps/api/src/config/validation.schema.ts` | Joi validation schema for env vars |

---

## Prisma Schema Models (22 total)

### Core Auth Models
1. **User** - with roles/permissions relations, soft deletes
2. **Role** - Spatie-equivalent
3. **Permission** - Spatie-equivalent
4. **ModelHasRole** - polymorphic pivot
5. **ModelHasPermission** - polymorphic pivot
6. **RoleHasPermission** - pivot

### Business Models
7. **Service** - gym services
8. **Plan** - pricing plans (belongs to Service)
9. **Member** - member profiles with codes, status enum
10. **Subscription** - member-plan bindings with status enum, subscription_fee (immutable)
11. **Invoice** - auto-numbered, links to subscription, balance tracking
12. **InvoiceTransaction** - payments/refunds with submission_key for idempotency
13. **Enquiry** - leads with pipeline status
14. **FollowUp** - follow-up activities for enquiries
15. **Expense** - expense tracking with categories
16. **Attendance** - member check-ins
17. **StaffAttendance** - staff check-ins
18. **StaffLeave** - staff leave requests
19. **StaffActivity** - polymorphic audit log
20. **CommunicationTemplate** - email templates
21. **CommunicationDelivery** - delivery tracking
22. **CommunicationAutomation** - automation rules

### System Models
23. **ActivityLog** - Spatie activity log
24. **PersonalAccessToken** - Sanctum equivalent
25. **Notification** - Laravel notifications
26. **Cache / CacheLock** - cache tables
27. **Job / JobBatch / FailedJob** - queue tables
28. **Import / Export / FailedImportRow** - member import/export

---

## Enums (9 total)
- `Status` (ACTIVE, INACTIVE, ARCHIVED)
- `SubscriptionStatus` (UPCOMING, ONGOING, EXPIRING, EXPIRED, RENEWED)
- `InvoiceStatus` (ISSUED, PAID, PARTIAL, OVERDUE, REFUND, CANCELLED)
- `EnquiryStatus` (LEAD, FOLLOW_UP_SCHEDULED, MEMBER, LOST)
- `FollowUpStatus` (PENDING, DONE)
- `ExpenseStatus` (PENDING, PAID, OVERDUE)
- `Gender` (MALE, FEMALE, OTHER)
- `CommunicationChannel` (EMAIL, SMS, WHATSAPP)
- `CommunicationDeliveryStatus` (PENDING, SENT, FAILED, BOUNCED, OPENED, CLICKED)
- `StaffLeaveType` (ANNUAL, SICK, CASUAL, MATERNITY, PATERNITY, UNPAID, OTHER)
- `FollowUpMethod` (CALL, EMAIL, IN_PERSON, WHATSAPP, OTHER)
- `InvoiceTransactionType` (PAYMENT, REFUND)

---

## Key Prisma Features to Map

| Laravel Feature | Prisma Equivalent |
|-----------------|-------------------|
| Soft deletes | `deletedAt DateTime?` + `@@index([deletedAt])` + middleware |
| Polymorphic relations | Separate relation fields (e.g., `subjectId`, `subjectType`) |
| Enum casts | Native Prisma enums |
| Auto-increment IDs | `@id @default(autoincrement())` |
| Foreign keys | `@relation` with `onDelete: Cascade/SetNull/Restrict` |
| Unique constraints | `@@unique([...])` |
| Indexes | `@@index([...])` |
| JSON columns | `Json` type |

---

## Implementation Order

1. Write complete `schema.prisma` with all models, enums, relations
2. Run `pnpm db:generate` to generate Prisma Client
3. Run `pnpm db:push` to create database schema (dev)
4. Create seed files
5. Run `pnpm db:seed` to populate demo data
6. Verify with `pnpm db:studio`
7. Run all quality gates: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`
8. Commit: `feat(prisma): complete schema with seeds`

---

## Acceptance Criteria (Phase 2 Done When)

- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes
- [ ] `pnpm build` passes
- [ ] Prisma schema generates without errors
- [ ] Database tables created via `db:push` (or migrate dev)
- [ ] All seeds run successfully creating demo data
- [ ] Demo login works (admin@gymie.local / password)
- [ ] Changes committed with message `feat(prisma): complete schema with seeds`