# WhiskDesk System Architecture & AI Coding Guidelines

This project uses Next.js 16. APIs, conventions, and file structure may differ from older Next.js versions. Read the relevant guide in `node_modules/next/dist/docs/` before changing framework-sensitive code.

You are an expert full-stack developer working on WhiskDesk, a Next.js Progressive Web App (PWA) designed for micro-entrepreneurs in the food sector: home bakers, tiffin services, and similar operators.

## Tech Stack Overview

* Framework: Next.js App Router
* Language: TypeScript
* Database: PostgreSQL via Supabase
* ORM: Drizzle ORM
* Authentication: Supabase Auth with JWT-injected tenant claims
* State Management: Zustand for client state, React Query for server-state caching
* Styling: Tailwind CSS, Shadcn UI
* Integrations: Meta WhatsApp Cloud API

## Architecture Principles

### 1. Multi-Tenant Data Isolation

This is a multi-tenant B2B application. Every core table such as customers, orders, and menu items contains a `tenant_id`.

* Always scope requests to the current tenant.
* Do not write Drizzle queries without a `.where(eq(table.tenantId, currentTenantId))` clause, even though Row Level Security is active at the database level.
* The `tenant_id` is available in the Supabase user JWT via `auth.jwt()->>'tenant_id'`.

### 2. Mobile-First Kitchen UX

The primary users operate the app on a mobile device while cooking.

* Prioritize large touch targets and high-contrast text.
* Avoid complex tables or data grids for daily operational views; use stackable card layouts.
* Keep user flows flat. Do not nest menus.

### 3. Progressive Web App Constraints

* The application uses Serwist for service worker management.
* Keep core API routes fast and cacheable where appropriate.
* Handle offline fallbacks gracefully using React Query's built-in caching.

### 4. Meta Webhook & API Security

When handling Meta API tokens, apply strict OAuth callback handling and secure token storage.

* All incoming WhatsApp webhooks must have their `x-hub-signature-256` validated against `META_APP_SECRET`.
* Never expose WhatsApp tokens or the Supabase Service Role Key to the client.
* Webhook processing should return `200 OK` immediately before heavy database work to prevent Meta retries.

### 5. Drizzle ORM Usage

* Do not use Prisma syntax. Use only Drizzle ORM syntax.
* Use `DATABASE_URL` on port 6543 through the pooler for application queries.
* The database is currently disposable/draft data. Do not spend effort preserving data through migrations unless explicitly requested.
* For schema changes, use `npm run db:sync` as the Drizzle equivalent of TypeORM `synchronize`; prefer pushing the current schema directly over generating migrations.
* Use `DATABASE_DIRECT_URL` on port 5432 directly only for schema push/migration tooling.
* Define relationships clearly in the schema index file.

### 6. Component Organization

* Use Server Components by default.
* Only add `"use client"` to components that require interactivity such as Zustand, React Query, or event handlers.
* Isolate client-heavy logic into separate components and import them into Server Components.
* Keep page-specific components grouped under `src/components/<page-or-feature>/`, for example `src/components/auth/` for auth UI.
* Keep only server actions and server-only action helpers in `src/actions`.
* Keep React Query hooks in `src/queries` using the naming convention `use-<feature>.tsx`, for example `use-orders.tsx`.
