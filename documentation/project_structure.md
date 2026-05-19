# AI Meeting Automation - Project Structure

This document provides a detailed overview of the directory structure and organization of the project, reflecting the current feature-based modular architecture and Next.js 16+ patterns.

## Repository Overview

```text
AI Meeting Automation/
├── documentation/          # Project documentation, high-level overviews, media assets, and architecture maps
│   ├── Application Photos/ # Screenshots and images of the application interface
│   └── Application Videos/ # Demo videos and screen recordings
├── frontend/               # Next.js 16+ App Router frontend
├── supabase/               # Database configuration, local setup, and migrations
├── package.json            # Root-level scripts (delegating to frontend) and Supabase CLI dependency
└── README.md               # Project overview and setup instructions
```

---

## Frontend Directory Structure (`/frontend`)

The frontend is built using **Next.js 16+**, **Tailwind CSS 4**, and **TypeScript**. It follows a strictly modular, feature-based architecture to ensure scalability and isolation of concerns.

### `/src` (Core Source Code)

```text
src/
├── app/                    # Routing, layouts, and page entrypoints
│   ├── (protected)/        # Auth-guarded routes (calendar, dashboard, notebook, onedrive, projects, tasks)
│   ├── api/                # API route handlers (Auth, Webhooks)
│   ├── login/              # Public login route
│   ├── error.tsx           # Global error page
│   ├── globals.css         # Global styles and Tailwind 4 entry
│   ├── layout.tsx          # Root layout
│   ├── not-found.tsx       # 404 fallback page
│   └── page.tsx            # Initial landing page & authentication redirect
├── components/             # Global UI primitives and shared layout/feedback components
│   ├── feedback/           # Loading, error, and status UI components (CenteredLoadingState, FullscreenMessage, InlineErrorState)
│   ├── layout/             # Sidebar navigation (ProtectedAppShell, Sidebar, sidebar-config)
│   └── ui/                 # shadcn/ui primitives (Button, Card, Dialog, etc.)
├── features/               # Modular business logic (The core of the app)
│   ├── auth/               # Azure AD authentication logic
│   ├── dashboard/          # Dashboard KPIs, metrics, and overview charts
│   ├── meetings/           # Calendar, transcript extraction, and transcript analysis
│   ├── onedrive/           # OneDrive folder syncing & file management (Rename, Delete, Sync operations)
│   ├── onenote/            # OneNote integration, notebooks, section lists, page views, and workspace views
│   ├── projects/           # AI project discovery and classification
│   └── tasks/              # Action item extraction, updates, and tracking
├── server/                 # Global server-side infrastructure
│   ├── cache/              # Caching layer for heavy/expensive external API responses (e.g. MS Graph queries)
│   └── clients/            # Shared API clients (Supabase, Microsoft Graph, OpenAI)
├── shared/                 # Shared utilities, configuration, and helpers
│   ├── config/             # Runtime environment validation (Zod), constants, and schema versions
│   ├── metadata/           # SEO and page metadata helpers
│   ├── observability/      # Logging, error tracing, and request error helpers
│   └── utils/              # Pure utility functions (formatting, concurrency, cn, transcript parsing)
├── types/                  # Global TypeScript definitions
├── instrumentation.ts      # Next.js observability entrypoint
├── middleware.ts           # Edge-level route protection & token management
└── proxy.ts                # Dev proxy helper (if applicable)
```

---

### `/app` — Routing & Layouts

- **`/(protected)`**: A route group that wraps all authenticated pages. Uses a shared layout that includes the sidebar navigation and app shell.
- **`/api`**: Contains route handlers, primarily for NextAuth.js credentials/OAuth and webhooks.
- **`globals.css`**: Utilizes **Tailwind CSS 4** with theme tokens defined as standard CSS variables.
- **`page.tsx`**: Serves as the landing redirect page, routing users to `/dashboard` if authenticated, or `/login` if not.
- **`error.tsx` / `not-found.tsx`**: Provides global error handling and custom 404 pages.

---

### `/features` — Feature-Based Modularity

Each business domain is isolated within its own folder under `src/features`. This is where the majority of the application logic resides.

**Internal Structure of a Feature:**
```text
features/{name}/
├── components/    # Feature-specific UI components and page-level views (e.g. ProjectsPage, NotebookDetailsPage)
├── lib/           # Internal helpers, hooks, or feature-specific business logic
├── server/        # Server Actions, data-fetching routines, and feature-specific services (e.g. onenote-service.ts)
├── types/         # Feature-specific TypeScript interfaces/types
├── index.ts       # Server entrypoint (exports components, server actions, and types)
└── index.client.ts # Client entrypoint (exports components, hooks, and types for use in client components)
```

- **Feature-first**: If a component is only used within "Meetings", it stays in `features/meetings/components`. If it becomes shared, it is refactored into the global `components/` directory.
- **Server Actions**: Mutations and backend queries are handled via Next.js Server Actions within the feature's `server/` directory, promoting close co-location of client and server code.
- **Export Discipline**: The `index.ts` and `index.client.ts` act as public boundaries. The App Router imports page-level views directly from the feature's index file.

---

### `/server` — Global Infrastructure

- **`/clients`**: Centralized initialization of external SDKs.
    - `supabase-admin.ts`: Supabase service-role client for backend operations.
    - `graph-client.ts`: Microsoft Graph API wrapper.
    - `openai-client.ts`: OpenAI client configuration.
- **`/cache`**: Caching infrastructure for caching heavy/expensive external API responses to avoid performance bottlenecks.

---

### `/shared` — Cross-Cutting Concerns

- **`/config`**: Uses **Zod** to validate environment variables at runtime (`env.ts`), ensuring the app doesn't start with missing configuration.
- **`/observability`**: Global error handling, tracing, and logging system (e.g., `error-trace.ts`, `request-error.ts`).
- **`/metadata`**: Helper functions to generate page SEO titles and meta tags dynamically.
- **`/utils`**: Pure, side-effect-free helper functions like transcript markdown parsing, concurrency controllers, classname merging, etc.

---

## Database (`/supabase`)

The backend database is powered by Supabase (PostgreSQL) with a normalized relational schema.

- **`config.toml`**: Supabase CLI configuration.
- **`migrations/`**: SQL migration files.
    - Standardized naming: `YYYYMMDDHHMMSS_description.sql`.
    - Focuses on relational integrity (FKs, Sequences, Indexes) for `meeting_action_items`, `meeting_decisions`, etc.

---

## Configuration Files

| File | Purpose |
|---|---|
| `next.config.ts` | Next.js configuration (Experimental features, Image domains, Custom headers) |
| `postcss.config.mjs` / `@tailwindcss/postcss` | Tailwind v4 PostCSS compilation setup |
| `components.json` | shadcn/ui configuration |
| `eslint.config.mjs` | ESLint rules and style checks |
| `tsconfig.json` | TypeScript compilation configurations |
| `vitest.config.ts` | Vitest testing framework configuration |
| `knip.json` | Dead code and unused dependency analysis configuration |
| `package.json` | Frontend dependencies (React 19, Next 16) and scripts |

---

## Key Architecture Decisions

### 1. Feature-Based vs. Layer-Based
We chose a **feature-based** approach over a traditional layer-based (controllers, services, views) approach. This reduces "folder hopping" when working on a specific piece of functionality.

### 2. Normalized Relational Schema
Transcript insights were migrated from unstructured JSONB to **normalized tables**. This allows for cross-meeting task aggregation, better indexing, and structured reporting.

### 3. Server Actions for Mutations
All data mutations are handled via **Next.js Server Actions**. This provides type safety between the client and server and simplifies the data flow by removing the need for ad-hoc API routes.

### 4. Runtime Config Validation
The `shared/config/env.ts` contract ensures that the application fails fast if critical environment variables (like `LLM_API_KEY`) are missing.

### 5. Runtime Caching & Database Query Pushdown
To combat high latency and rate-limiting from external APIs (Microsoft Graph, OpenAI):
- **Graph Caching:** An in-memory runtime caching layer (`onenote-runtime-cache.ts`) caches list requests for notebooks, sections, and pages, ensuring instant navigation.
- **Database Query Pushdown:** Critical filters (such as date ranges for meetings and owner matching for tasks) are executed directly in the Supabase database using Postgres query operators (`gte`, `lte`, `.or(...)`), avoiding fetching all records into Next.js memory.
- **Graph Paging Limits:** External endpoints like the Graph group chats API are limited to a safe number of pages (e.g., maximum 2 pages) during live requests to guarantee responsive loading times.
- **Batch Processing:** Project details utilize cached batch fetches (`getBatchStoredProjectInsights`) to minimize roundtrips for stored insights.

---

*Updated: 2026-05-19*
