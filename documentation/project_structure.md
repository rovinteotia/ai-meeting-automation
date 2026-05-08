# AI Meeting Automation - Project Structure

This document provides a detailed overview of the directory structure and organization of the project, reflecting the current feature-based modular architecture and Next.js 15+ patterns.

## Repository Overview

```text
AI Meeting Automation/
├── documentation/          # Project documentation and architecture maps
├── frontend/               # Next.js 15+ App Router frontend
├── supabase/               # Database configuration and migrations
├── package.json            # Root-level dependencies (Supabase CLI)
└── README.md               # Project overview and setup instructions
```

---

## Frontend Directory Structure (`/frontend`)

The frontend is built using **Next.js 16+**, **Tailwind CSS 4**, and **TypeScript**. It follows a strictly modular, feature-based architecture to ensure scalability and isolation of concerns.

### `/src` (Core Source Code)

```text
src/
├── app/                    # Routing, layouts, and page entrypoints
│   ├── (protected)/        # Auth-guarded routes (dashboard, calendar, etc.)
│   ├── api/                # API route handlers (Auth, Webhooks)
│   ├── login/              # Public login route
│   ├── layout.tsx          # Root layout
│   └── globals.css         # Global styles and Tailwind 4 entry
├── components/             # Global UI primitives and shared layout components
│   ├── layout/             # Sidebar, Navbar, etc.
│   └── ui/                 # shadcn/ui primitives (Button, Card, etc.)
├── config/                 # Global application constants
├── features/               # Modular business logic (The core of the app)
│   ├── auth/               # Azure AD authentication logic
│   ├── dashboard/          # Dashboard KPIs and overview
│   ├── meetings/           # Calendar and transcript analysis
│   ├── projects/           # AI project discovery
│   └── tasks/              # Action item management
├── server/                 # Global server-side infrastructure
│   ├── clients/            # Shared API clients (Supabase, Graph, OpenAI)
│   └── observability/      # Logging and error reporting helpers
├── shared/                 # Shared utilities and configuration
│   ├── config/             # Runtime environment validation (Zod)
│   ├── metadata/           # SEO and app metadata helpers
│   └── utils/              # Pure utility functions
├── types/                  # Global TypeScript definitions
├── instrumentation.ts      # Next.js observability entrypoint
└── middleware.ts           # Edge-level route protection
```

---

### `/app` — Routing & Layouts

- **`/(protected)`**: A route group that wraps all authenticated pages. Uses a shared layout for the sidebar and navigation.
- **`/api`**: Contains route handlers, primarily for NextAuth.js and any external-facing endpoints.
- **`globals.css`**: Utilizes **Tailwind CSS 4** with theme tokens defined as CSS variables.

---

### `/features` — Feature-Based Modularity

Each business domain is isolated within its own folder under `src/features`. This is where the majority of the application logic resides.

**Internal Structure of a Feature:**
```text
features/{name}/
├── components/    # Components scoped to this feature
├── lib/           # Internal helpers or feature-specific logic
├── routes/        # Page-level components for this feature
├── server/        # Server Actions and feature-specific services
└── {name}.types.ts # TypeScript interfaces for the feature
```

- **Feature-first**: If a component is only used within "Meetings", it stays in `features/meetings/components`.
- **Server Actions**: Mutations are handled via Server Actions within the feature's `server/` directory, promoting co-location.

---

### `/server` — Global Infrastructure

- **`/clients`**: Centralized initialization of external SDKs.
    - `supabase-admin.ts`: Supabase service-role client for backend operations.
    - `graph-client.ts`: Microsoft Graph API wrapper.
    - `openai-client.ts`: LLM provider configuration.

---

### `/shared` — Cross-Cutting Concerns

- **`/config`**: Uses **Zod** to validate environment variables at runtime (`env.ts`), ensuring the app doesn't start with missing configuration.
- **`/utils`**: High-level utilities like transcript cleaning, formatting, and common data transformations.

---

## Database (`/supabase`)

The backend is powered by Supabase (PostgreSQL) with a normalized relational schema.

- **`config.toml`**: Supabase CLI configuration.
- **`migrations/`**: SQL migration files.
    - Standardized naming: `YYYYMMDDHHMMSS_description.sql`.
    - Focuses on relational integrity (FKs, Sequences) for `meeting_action_items`, `meeting_decisions`, etc.

---

## Configuration Files

| File | Purpose |
|---|---|
| `next.config.ts` | Next.js configuration (Experimental features, Image domains) |
| `tailwind.config.js` | Tailwind 4 legacy config (if applicable) |
| `components.json` | shadcn/ui configuration |
| `package.json` | Project dependencies (React 19, Next 16) |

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

---

*Updated: 2026-05-08*
