# AI Meeting Automation - Project Structure

This document provides an overview of the directory structure and organization of the project, specifically focusing on the Next.js frontend following the migration to a clean `src`-based architecture.

## Frontend Directory Structure (`/frontend`)

The frontend is built using Next.js 16+ (App Router), Tailwind CSS 4, and TypeScript. It follows industry standards for scalability and separation of concerns.

### `/src` (Core Source Code)

The `src` directory contains all functional code, separated from project-level configuration files.

```
src/
├── app/
│   ├── (dashboard)/
│   │   ├── _actions/
│   │   │   └── transcript.ts
│   │   ├── _components/
│   │   │   └── MeetingList.tsx
│   │   ├── error.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── api/
│   │   └── auth/
│   │       └── [...nextauth]/
│   │           └── route.ts
│   ├── error.tsx
│   ├── not-found.tsx
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── features/
│   │   └── meetings/
│   ├── ui/                     (shadcn/ui primitives)
│   └── providers/
│       └── AuthProvider.tsx
│
├── hooks/
│   └── useMeetings.ts
│
├── lib/
│   ├── auth.ts
│   ├── utils.ts
│   └── constants.ts
│
├── services/
│   └── meetings.ts
│
├── types/
│   └── index.ts
│
└── middleware.ts
```

---

### `/app` — Next.js App Router

- **`/(dashboard)`**: Route group for the main authenticated application view.
  - **`_actions/`**: Server Actions scoped to the dashboard. Prefixed with `_` to be excluded from routing. E.g., `transcript.ts` for AI processing calls.
  - **`_components/`**: Components used *exclusively* by dashboard pages. Kept co-located to avoid polluting the global `/components` directory.
  - **`error.tsx`**: React error boundary for the dashboard segment. Catches runtime errors and shows a fallback UI without crashing the entire app.
  - **`loading.tsx`**: Automatic Suspense boundary — shown during Server Component data fetching.
  - **`page.tsx`**: The main authenticated dashboard view.

- **`/api/auth/[...nextauth]`**: NextAuth.js catch-all route handler for Microsoft Azure AD.

- **`error.tsx`**: Root-level error boundary. Catches unhandled errors outside any nested segment boundaries.

- **`not-found.tsx`**: Custom 404 page rendered when `notFound()` is called or a route doesn't match.

- **`layout.tsx`**: Root layout — wraps the entire app with `AuthProvider` and applies global styles.

- **`globals.css`**: Tailwind CSS 4 entry point with theme tokens and CSS variable definitions.

---

### `/components` — Reusable Components

- **`/features`**: Components tied to specific business domains (e.g., `meetings/`). Each subdirectory owns its own logic, styles, and sub-components.

- **`/ui`**: Atomic, unstyled-by-default UI primitives managed by [shadcn/ui](https://ui.shadcn.com/) (e.g., `Button`, `Card`, `Dialog`). Do not add business logic here.

- **`/providers`**: React Context providers. E.g., `AuthProvider.tsx` wraps the app in a NextAuth `SessionProvider`.

> **Convention**: Components should be named in `PascalCase`. Index barrel files (`index.ts`) are acceptable within feature folders for cleaner imports, but avoid deep re-export chains.

---

### `/hooks`

Custom React hooks that encapsulate stateful or side-effectful logic. Keeps component files thin.

```ts
// Example: src/hooks/useMeetings.ts
export function useMeetings() {
  // Wraps SWR or React Query fetching logic for meeting data
}
```

> **Rule**: A hook belongs here if it is used by more than one component, or if it manages non-trivial state/effects that would clutter a component file.

---

### `/lib` — Core Libraries & Utilities

- **`auth.ts`**: NextAuth.js configuration, including Azure AD provider setup and token refresh logic.

- **`utils.ts`**: Shared, stateless utility functions (e.g., VTT transcript cleaning, date formatting). Functions here must be pure and have no side effects.

- **`constants.ts`**: App-wide constants to avoid magic strings and numbers scattered across the codebase.

```ts
// Example: src/lib/constants.ts
export const ROUTES = {
  DASHBOARD: '/',
  LOGIN: '/api/auth/signin',
} as const;

export const API = {
  GRAPH_BASE_URL: 'https://graph.microsoft.com/v1.0',
} as const;
```

---

### `/services` — External Service Integrators

Each file is a client for a single external API or service. Logic here is async and I/O-bound.

- **`meetings.ts`**: Microsoft Graph API client for Calendar and Online Meetings.

> **Convention**: Services should export named async functions, not classes. Keep HTTP logic here; keep business/transformation logic in `/lib/utils.ts`.

---

### `/types` — TypeScript Definitions

Global TypeScript interfaces and types shared across the app. Prefer co-locating types with the module they belong to when only used in one place; only promote to `/types` when shared across multiple modules.

---

### `middleware.ts`

Place at `src/middleware.ts` to protect routes via NextAuth at the Edge layer — before a request reaches any page or API route.

```ts
// src/middleware.ts
export { default } from 'next-auth/middleware';

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
```

> This is the canonical way to enforce authentication in Next.js App Router. Without it, authenticated routes rely solely on server-side session checks, which is later and less efficient.

---

## Configuration Files (Root of `/frontend`)

| File | Purpose |
|---|---|
| `package.json` | Dependencies and scripts |
| `tsconfig.json` | TypeScript config with `@/*` path alias pointing to `src/*` |
| `components.json` | shadcn/ui configuration for component generation |
| `next.config.ts` | Next.js framework configuration |
| `.env.local` | Environment variables (Azure AD credentials, LLM API keys) — never committed to version control |

> **Tip**: Add a `.env.example` file to the repo with all required variable keys (values blank). This documents the required environment contract for new developers.

---

## Backend & Integration

- **`documentation/`**: Project documentation and architecture maps.
- **Azure Functions**: Python-based serverless functions (located in the root workspace) for extended automation tasks that exceed the execution limits of Next.js API routes (e.g., long-running AI processing pipelines).

---

## Key Architecture Decisions

### Why `_actions/` and `_components/` are co-located with the route

Next.js App Router encourages co-location. Keeping route-specific Server Actions and components next to the page that uses them avoids premature abstraction. Only promote to the global `/components` directory when something is reused across multiple routes.

### Why Server Actions over API Routes for mutations

Server Actions (`_actions/`) in Next.js 16+ handle form submissions and data mutations with zero boilerplate, automatic CSRF protection, and direct access to the server context. API Routes (`/api`) are reserved for external consumers (webhooks, mobile clients, third-party integrations).

### Why a `/hooks` directory

Business logic co-located inside component files is hard to test and hard to share. Extracting stateful logic into hooks gives you a clean seam for unit testing and reuse across components.

### Why `middleware.ts` for auth

Edge Middleware runs before the request hits the Node.js runtime. Authentication checks in middleware protect all routes simultaneously and are faster than per-page session checks.

---

*Updated: 2026-04-30*
