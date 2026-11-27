# Agent Context — Multi-Tenant SaaS Core

> This file provides project-wide context for any agent or developer working on this codebase.

---

## Project Summary

A **multi-tenant SaaS backend** built as a technical assessment for Softlligence Technologies. The system supports multiple organizations (tenants) with strict data isolation, subscription-based feature gating, and role-based access control.

**Deliverables**: Backend API (Node.js/Express), minimal frontend (React+Vite), live deployment, Swagger docs, seeded test credentials.

---

## Architecture

### Multi-Tenant Strategy: Database-per-Tenant

Two categories of databases sharing a single backend server:

```
┌──────────────────────────────────┐
│         Control Plane DB         │
│  tenant, user, plan, feature,   │
│  plan_feature, refresh_token    │
└──────────────┬───────────────────┘
               │ tenant.db_url
       ┌───────┴────────┐
       ▼                ▼
┌─────────────┐  ┌─────────────┐
│ Tenant DB A │  │ Tenant DB B │   ... N tenant DBs
│  member     │  │  member     │
│  project    │  │  project    │
│  task       │  │  task       │
│  audit_log  │  │  audit_log  │
└─────────────┘  └─────────────┘
```

- **Control Plane DB**: Platform-wide data — tenants, users (auth), plans, features.
- **Tenant DBs**: Each tenant gets its own Postgres DB with identical schema. No `tenantId` columns — isolation is physical.
- **Prisma v7**: Two separate schemas (`prisma-control/`, `prisma-tenant/`), two generated clients, two migration pipelines.

### Request Flow

```
HTTP Request
  → Express middleware pipeline
    → authenticate (JWT → user identity)
      → resolveTenantDb (lookup tenant → LRU-cached PrismaClient → AsyncLocalStorage)
        → requireRole (platform-level RBAC)
          → requireFeature (plan-based feature gate)
            → validate (Zod schema)
              → controller → service → ctx().tenantPrisma → Tenant DB
```

### AsyncLocalStorage — Per-Request Context

Instead of augmenting `req`, the entire request context lives in `AsyncLocalStorage`:

```ts
import { ctx } from '../lib/request-context';

// Anywhere in the call stack during a request:
ctx().user           // { id, role, tenantId }
ctx().tenantPrisma   // PrismaClient connected to this tenant's DB
ctx().tenant         // { id, name, slug, planId }
ctx().enabledFeatures // Set<string> of active feature keys
```

Services are pure functions with zero Express coupling. Testable by wrapping calls in `requestContext.run(mockCtx, ...)`.

---

## Tech Stack

| Layer       | Technology                     |
| ----------- | ------------------------------ |
| Runtime     | Node.js + TypeScript           |
| Framework   | Express.js                     |
| ORM         | Prisma v7 (multi-DB)          |
| Database    | PostgreSQL (Neon serverless)   |
| Auth        | JWT (access + refresh tokens)  |
| Validation  | Zod                            |
| API Docs    | Swagger (`swagger-ui-express`) |
| Frontend    | React + Vite (minimal)         |

---

## Project Structure

```
src/
├── index.ts                          # Server entry point
├── app.ts                            # Express app (middleware + route mounting)
├── config/env.ts                     # Zod-validated environment variables
├── lib/
│   ├── control-prisma.ts             # Control plane PrismaClient singleton
│   ├── tenant-db-cache.ts            # LRU cache of tenant PrismaClients
│   └── request-context.ts            # AsyncLocalStorage + ctx() accessor
├── middleware/
│   ├── authenticate.ts               # JWT verification
│   ├── resolve-tenant-db.ts          # Tenant → PrismaClient resolution
│   ├── require-role.ts               # RBAC guard
│   ├── require-feature.ts            # Feature gate
│   ├── validate.ts                   # Zod validation factory
│   └── error-handler.ts              # Centralized error handling
├── modules/
│   ├── auth/                         # Login, register, refresh, logout, me
│   ├── admin/
│   │   ├── plans/                    # Plan CRUD + feature toggle
│   │   ├── features/                 # Feature CRUD
│   │   ├── tenants/                  # Tenant CRUD + provisioning
│   │   └── users/                    # User CRUD
│   ├── members/                      # Tenant-scoped member management
│   ├── projects/                     # Tenant-scoped project CRUD
│   ├── tasks/                        # Tenant-scoped task CRUD (nested under project)
│   ├── audit-logs/                   # Tenant-scoped audit log read
│   └── analytics/                    # Tenant-scoped aggregated stats
├── provisioners/
│   ├── db-provisioner.interface.ts   # Abstract provisioner
│   └── manual.provisioner.ts         # Pre-configured DB URLs
└── utils/
    ├── api-error.ts                  # Custom error class
    ├── jwt.ts                        # Token sign/verify helpers
    ├── password.ts                   # bcrypt helpers
    └── pagination.ts                 # Pagination utilities
prisma-control/                       # Control plane Prisma schema + config + migrations
prisma-tenant/                        # Tenant Prisma schema + config + migrations
docs/                                 # Internal docs (.gitignored)
```

Each module follows the pattern:
- `*.router.ts` — Express router with route definitions + middleware wiring
- `*.service.ts` — Business logic (pure functions using `ctx()`)
- `*.schema.ts` — Zod schemas for request validation

---

## Key Concepts

### Roles (Platform-Level)

| Role           | Scope         | Can do                                           |
| -------------- | ------------- | ------------------------------------------------ |
| `SUPER_ADMIN`  | Platform      | Manage plans, features, tenants, all users       |
| `TENANT_ADMIN` | Single tenant | Manage members, full CRUD on tenant resources    |
| `TENANT_USER`  | Single tenant | Read/write on tenant resources (no member mgmt)  |

### Roles (Tenant-Level)

The `member` table in each tenant DB has its own `role` field (`ADMIN` / `USER`) for tenant-scoped authorization, independent of the platform-level role.

### Feature Gating

Features are toggled per plan via the `plan_feature` junction table. The `requireFeature(key)` middleware checks the current tenant's plan before allowing access. The frontend reads enabled features from `GET /api/auth/me` to conditionally render UI.

| Feature Key   | Description                    |
| ------------- | ------------------------------ |
| `PROJECTS`    | Project CRUD                   |
| `TASKS`       | Task management                |
| `AUDIT_LOGS`  | Activity audit trail           |
| `ANALYTICS`   | Aggregated stats dashboard     |

### Tenant DB Provisioning

Behind a `DbProvisioner` interface. Currently uses `ManualProvisioner` (pre-configured URLs). Swappable to `NeonProvisioner` (API-based creation) without touching any other code.

---

## Implementation Phases

| Phase | Description                              | Status  |
| ----- | ---------------------------------------- | ------- |
| 1     | Scaffolding, Prisma schemas, core infra  | Planned |
| 2     | Auth module + middleware chain           | Planned |
| 3     | Super Admin modules (plans, features, tenants, users) | Planned |
| 4     | Tenant-scoped modules (members, projects, tasks, audit, analytics) | Planned |
| 5     | Swagger docs, seed script, README       | Planned |
| 6     | Minimal frontend                         | Planned |
| 7     | Deployment                               | Planned |

Detailed per-phase plans with commit breakdowns are in `docs/plans/`.

---

## Development Workflow & Commit Strategy

Before implementing any phase or task:
1. **Plan in detail first**: Every phase has a detailed plan in `docs/plans/phase-<n>-*.md`.
2. **Split tasks per commit**: Each task is broken down into small, atomic commits so diffs stay focused and easy to review.
3. **Include critical snippets/pseudocode**: Non-trivial logic (middleware, AsyncLocalStorage, Prisma multi-DB cache, feature gating, audit logging) is sketched out in the plan before coding.
4. **List files to change**: Each commit explicitly lists the files to be created or modified.
5. **Verify before moving on**: Run typecheck/build/smoke checks at each phase checkpoint.

---

## Conventions

- **Snake_case** for database columns, **camelCase** for TypeScript.
- Prisma handles the mapping via `@map` / `@@map`.
- All IDs are UUIDs.
- All tables have `created_at` / `updated_at` (except `audit_log` — append-only, no `updated_at`).
- API responses follow `{ data, meta? }` for success, `{ error, details? }` for errors.
- Pagination via `?page=1&limit=20`, response includes `{ data, meta: { total, page, limit, totalPages } }`.

---

## Internal Docs

All under `/docs/` (.gitignored):

- `TECHNICAL_DECISIONS.md` — Architecture rationale
- `API_ROUTES.md` — All 38 endpoints
- `ERD.dbml` — Full schema in DBML
- `IMPLEMENTATION_PLAN.md` — Phase breakdown with time estimates
- `plans/` — Detailed per-phase task plans with commit strategy
