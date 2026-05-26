# WhiskDesk System Architecture & AI Coding Guidelines

You are an expert full-stack developer working on WhiskDesk, a Next.js Progressive Web App (PWA) designed for micro-entrepreneurs in the food sector (home bakers, tiffin services).

## Tech Stack Overview
*   **Framework:** Next.js (App Router)
*   **Language:** TypeScript
*   **Database:** PostgreSQL (via Supabase)
*   **ORM:** Drizzle ORM
*   **Authentication:** Supabase Auth (with JWT-injected tenant claims)
*   **State Management:** Zustand (Client-side), React Query (Server-state caching)
*   **Styling:** Tailwind CSS, Shadcn UI
*   **Integrations:** Meta WhatsApp Cloud API

## Architecture Principles

### 1. Multi-Tenant Data Isolation
This is a multi-tenant B2B application. Every core table (customers, orders, products) contains a `tenant_id`. 
*   Always assume requests must be scoped to the current tenant.
*   Do not write Drizzle queries without a `.where(eq(table.tenantId, currentTenantId))` clause, even though Row Level Security (RLS) is active at the database level.
*   The `tenant_id` is available in the Supabase user JWT via `auth.jwt()->>'tenant_id'`.

### 2. Mobile-First Kitchen UX
The primary users are operating the app on a mobile device while cooking.
*   UI components must prioritize large touch targets and high-contrast text.
*   Avoid complex tables or data grids for daily operational views; use stackable card layouts.
*   Keep user flows completely flat. Do not nest menus.

### 3. Progressive Web App (PWA) Constraints
*   The application uses Serwist for service worker management.
*   Ensure that core API routes remain fast and cacheable where appropriate.
*   Always handle offline fallbacks gracefully using React Query's built-in caching.

### 4. Meta Webhook & API Security
When handling the Meta API tokens, ensure strict OAuth callback handling and secure token storage, applying the same rigor required for MS Graph mail access integrations.
*   All incoming WhatsApp webhooks must have their `x-hub-signature-256` validated against the `META_APP_SECRET`. 
*   Never expose WhatsApp tokens or the Supabase Service Role Key to the client.
*   All webhook processing should return a `200 OK` immediately before doing heavy database work to prevent Meta from retrying the delivery.

### 5. Drizzle ORM Usage
*   Do not use Prisma syntax. Use only Drizzle ORM syntax.
*   Use `DATABASE_URL` (port 6543, pooler) for application queries.
*   Use `DATABASE_DIRECT_URL` (port 5432, direct) only for migrations.
*   Always define relationships clearly in the schema index file.

### 6. Component Organization
*   Use Server Components by default.
*   Only add `'use client'` to components that require interactivity (Zustand, React Query, onClick handlers).
*   Isolate client-heavy logic into separate components and import them into Server Components.