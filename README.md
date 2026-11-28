# Multi-Tenant SaaS Core Backend

A production-ready multi-tenant SaaS backend built with **Node.js**, **Express**, **TypeScript**, and **Prisma v7** featuring **database-per-tenant physical isolation**, **JWT authentication with refresh token rotation**, **RBAC**, **dynamic plan-based feature gating**, and **Swagger / OpenAPI 3.0 documentation**.

---

## Architecture Overview

### Database-per-Tenant Isolation

The platform separates global SaaS management from tenant workspace data across isolated PostgreSQL databases:

1. **Control Plane Database** (`prisma-control/schema.prisma`):
   - `Plan` & `Feature` & `PlanFeature`: Defines subscription tiers and feature toggle matrices (`PROJECTS`, `TASKS`, `AUDIT_LOGS`, `ANALYTICS`).
   - `Tenant`: Stores tenant metadata (`slug`, `name`, `planId`, `isActive`) and its dedicated `dbUrl`.
   - `User`: Global user directory with roles (`SUPER_ADMIN`, `TENANT_ADMIN`, `TENANT_USER`) and optional `tenantId`.
   - `RefreshToken`: Persisted refresh token JTIs for revocation and rotation.

2. **Tenant Databases** (`prisma-tenant/schema.prisma`):
   - `Member`: Tenant-scoped user profile (`userId` soft-linked to Control Plane `User.id`).
   - `Project`: Tenant projects with creator tracking and status (`ACTIVE` / `ARCHIVED`).
   - `Task`: Tasks nested under projects with status (`TODO` / `IN_PROGRESS` / `DONE`), priority (`LOW` / `MEDIUM` / `HIGH`), and assignee.
   - `AuditLog`: Immutable activity trail (`CREATE`, `UPDATE`, `DELETE`) recording member, entity, and JSON diff changes.

### Request Lifecycle

```text
Request ─▶ authenticate (JWT) ─▶ resolveTenantDb (Control DB lookup + LRU Client Cache + AsyncLocalStorage)
                                       │
                                       ├─▶ requireRole(...)
                                       └─▶ requireFeature(...) ─▶ Service uses tenantCtx().tenantPrisma
```

- An **LRU cache** (`src/lib/tenant-db-cache.ts`) pools up to 50 tenant `PrismaClient` instances with automatic idle eviction.
- **`AsyncLocalStorage`** (`src/lib/tenant-context.ts`) propagates the resolved `tenantPrisma`, `tenant`, and `enabledFeatures` Set through the request without passing DB clients manually.

---

## Tech Stack

- **Runtime & Framework**: Node.js 22+, Express 4, TypeScript 5
- **ORM & Databases**: Prisma v7 (`@prisma/adapter-pg`, `pg`), PostgreSQL
- **Auth & Security**: `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`
- **Validation**: `zod`
- **API Docs**: `swagger-jsdoc`, `swagger-ui-express`

---

## Getting Started

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment & Start Local PostgreSQL

Copy `.env.example` to `.env` and fill in your PostgreSQL connection strings and JWT secrets:

```bash
cp .env.example .env
```

For local development before deploying to Neon, start the bundled `postgres:18-alpine` container (exposes port `5432` and initializes `saas_control`, `saas_tenant_template`, `saas_tenant_acme`, and `saas_tenant_globex`), or run the entire stack (Postgres + Backend + Frontend) via Docker Compose:

```bash
# Database only (for local pnpm dev)
docker compose up -d postgres

# Full Dockerized stack (Postgres + Backend on :3000 + Frontend on :5173)
docker compose up -d --build
```

Required variables:
- `CONTROL_DATABASE_URL` — PostgreSQL URL for the Control Plane database
- `TENANT_DATABASE_URL` — PostgreSQL URL template for running tenant migrations
- `TENANT_DB_ACME` / `TENANT_DB_GLOBEX` — Pre-provisioned tenant DB URLs (used by `ManualProvisioner` and seed scripts)
- `JWT_SECRET` & `JWT_REFRESH_SECRET` — Strong signing secrets

### Database Provisioning Modes

The backend supports two provisioning strategies via `PROVISIONER_TYPE`:

1. **`manual` (Default)**:
   - Resolves tenant databases from `TENANT_DB_<SLUG>` environment variables or explicit `dbUrl` in `POST /api/admin/tenants`.
2. **`neon` (Production Serverless PostgreSQL)**:
   - Programmatically creates dedicated databases per tenant on a shared Neon branch using the Neon REST API.
   - **Auto-migration**: Automatically runs pending tenant migrations (`prisma migrate deploy`) upon database creation so newly provisioned workspaces are immediately operational.
   - **Rollback on failure**: If migration fails, deletes the newly created Neon database to avoid orphaned/unmigrated databases.
   - Configuration (`.env`):
     - `PROVISIONER_TYPE="neon"`
     - `NEON_API_KEY` — Neon Console API key
     - `NEON_PROJECT_ID` — Neon Project ID
     - `NEON_DB_USER` & `NEON_DB_PASSWORD` — Database user credentials
     - `NEON_BRANCH_ID` (optional, auto-discovers primary branch)
     - `NEON_DB_HOST` (optional, auto-discovers compute endpoint host)

### 3. Generate Prisma Clients & Run Migrations

```bash
# Generate both Control Plane and Tenant Prisma clients
pnpm generate

# Run migrations on the Control Plane DB
pnpm migrate:control

# Run migrations on a Tenant DB (uses TENANT_DATABASE_URL)
pnpm migrate:tenant
```

For production deployments (`migrate deploy`):

```bash
pnpm deploy:control          # control plane
pnpm deploy:tenant           # template DB (authoring baseline)
pnpm deploy:tenants          # fan out to every tenant, active or suspended
```

#### Migrating Tenant Databases (`deploy:tenants`)

`pnpm deploy:tenants` queries all tenants from the Control Plane (without filtering by `isActive`) and deploys pending tenant migrations directly to their respective databases:
- **Suspended Tenants Included**: Migrates both active and suspended tenants so schemas stay uniform and reactivating a tenant never fails due to schema drift.
- **Deduplication**: Tenants sharing the same connection string (e.g. pre-provisioned or pooled DBs) are migrated only once.
- **Bounded Concurrency**: Migrations run with controlled concurrency (default: `4`) to prevent connection spikes on database providers (e.g., Neon).
- **Control DB Protection**: Guardrail check refuses to run if any tenant `db_url` points to `CONTROL_DATABASE_URL`.
- **Fault-Tolerant Reporting**: Per-tenant error isolation ensures one unreachable database does not abort the rest; outputs a full summary table and exits with code `1` if any failed.

CLI Options:
```bash
# Preview targets and redacted connection hosts without executing migrations
pnpm deploy:tenants --dry-run

# Migrate only specific tenant slug(s)
pnpm deploy:tenants --slug=acme
pnpm deploy:tenants --slug=acme,globex

# Adjust concurrency level
pnpm deploy:tenants --concurrency=2
```

### 4. Seed the Databases

The seed scripts are idempotent and populate plans, features, tenants, users, tenant members, sample projects, tasks, and audit logs:

```bash
pnpm seed
```

Or run individually:

```bash
pnpm seed:control
pnpm seed:tenant
```

### 5. Run the Servers

```bash
# Start backend API (runs on PORT=3000 by default)
pnpm dev

# In a separate terminal, start the React + Vite frontend (runs on http://localhost:5173)
pnpm dev:frontend
```

---

## Frontend Overview (Vite + React + Tailwind)

A lightweight, production-grade frontend built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **Axios**, and **TanStack React Query**:

- **1-Click Demo Profiles**: Instant login switcher for Super Admin, Acme Admin (Basic), Acme User (Basic), Globex Admin (Pro), and Globex User (Pro).
- **Super Admin Feature Matrix**: Interactive toggle table to instantly enable/disable `PROJECTS`, `TASKS`, `AUDIT_LOGS`, and `ANALYTICS` per plan tier.
- **Tenant Workspace**: Dynamic tab bar with automatic feature locking (e.g. Acme on Basic sees locked banners for Pro features until upgraded or toggled by Super Admin).
- **Tenant Isolation**: Projects and tasks operate solely against each tenant's isolated PostgreSQL database.

---

## API Documentation (Swagger)

Once the server is running, interactive OpenAPI 3.0 documentation is available at:

- **Swagger UI**: `http://localhost:4000/api/docs` (or `http://localhost:<PORT>/api/docs` matching your `.env`)
- **OpenAPI JSON**: `http://localhost:4000/api/docs.json`
- **Health Check**: `GET /health`

### Endpoint Summary

| Scope | Base Path | Auth / Gate |
| :--- | :--- | :--- |
| **Auth** | `/api/auth` | Public (`register`, `login`, `refresh`) / Bearer (`logout`, `me`) |
| **Admin — Features** | `/api/admin/features` | `SUPER_ADMIN` |
| **Admin — Plans** | `/api/admin/plans` | `SUPER_ADMIN` (`PUT /:planId/features` toggles feature matrix) |
| **Admin — Tenants** | `/api/admin/tenants` | `SUPER_ADMIN` |
| **Admin — Users** | `/api/admin/users` | `SUPER_ADMIN` |
| **Tenant — Members** | `/api/members` | `resolveTenantDb` + `TENANT_ADMIN` for mutations |
| **Tenant — Projects** | `/api/projects` | `resolveTenantDb` + `requireFeature("PROJECTS")` |
| **Tenant — Tasks** | `/api/projects/:projectId/tasks` | `resolveTenantDb` + `requireFeature("TASKS")` |
| **Tenant — Audit Logs** | `/api/audit-logs` | `resolveTenantDb` + `requireFeature("AUDIT_LOGS")` |
| **Tenant — Analytics** | `/api/analytics/overview` | `resolveTenantDb` + `requireFeature("ANALYTICS")` |

---

## Deployment Checklist (Neon + Render/Railway + Vercel)

1. **Provision Databases (Neon)**: Create 1 Control Plane DB and 2 Tenant DBs (`acme`, `globex`).
2. **Migrate & Seed**:
   ```bash
   pnpm deploy:control
   pnpm deploy:tenant   # Migrates template DB (authoring baseline)
   pnpm deploy:tenants  # Migrates all registered tenant DBs (active & suspended)
   pnpm seed
   ```
3. **Backend (Render / Railway)**:
   - Build: `pnpm install && pnpm generate && pnpm build`
   - Start: `pnpm start`
   - Env: `CONTROL_DATABASE_URL`, `TENANT_DB_ACME`, `TENANT_DB_GLOBEX`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`
4. **Frontend (Vercel / Netlify)**:
   - Root directory: `frontend`
   - Build: `pnpm build` (`dist/`)
   - Env: `VITE_API_BASE_URL` pointing to your live backend URL

---

## Seeded Test Credentials

All seeded accounts use the password: `Password123!`

| Role | Email | Tenant | Plan | Enabled Features |
| :--- | :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | `admin@saas.com` | — (Platform) | — | Full admin access (`/api/admin/*`) |
| `TENANT_ADMIN` | `admin@acme.com` | Acme Corp (`acme`) | **Basic** | `PROJECTS`, `TASKS` |
| `TENANT_USER` | `user@acme.com` | Acme Corp (`acme`) | **Basic** | `PROJECTS`, `TASKS` |
| `TENANT_ADMIN` | `admin@globex.com` | Globex Inc (`globex`) | **Pro** | `PROJECTS`, `TASKS`, `AUDIT_LOGS`, `ANALYTICS` |
| `TENANT_USER` | `user@globex.com` | Globex Inc (`globex`) | **Pro** | `PROJECTS`, `TASKS`, `AUDIT_LOGS`, `ANALYTICS` |

---

## Testing

Run the unit and schema validation test suite:

```bash
pnpm test
```

Type-check and build:

```bash
pnpm build
```
