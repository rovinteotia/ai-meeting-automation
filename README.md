# AI Meeting Automation

AI Meeting Automation is a Next.js 16 workspace for Microsoft 365 users that brings together:

- Microsoft sign-in with Azure AD via `next-auth`
- Outlook calendar meeting retrieval through Microsoft Graph
- On-demand Teams transcript analysis with an OpenAI-compatible model
- AI-assisted project discovery from recent Teams chats
- Centralized task management for meeting action items
- Supabase-backed storage with a normalized relational schema for insights
- **Scalable Architecture:** Modular feature-based structure with centralized observability and schema versioning

The active app lives in [`frontend`](./frontend).

## Current Scope

Implemented right now:

- **Protected App Shell:** Integrated dashboard, calendar, projects, and tasks routes with persistent session handling.
- **Azure AD Auth:** Secure login with proactive token refresh for uninterrupted Microsoft Graph access.
- **Dynamic Dashboard:** Real-time KPIs for action items, risk severity charts, and upcoming meeting lists.
- **Intelligent Calendar:** Browsing with date filters and instant Teams join links.
- **Transcript Analysis:** Structuring raw VTT transcripts into summaries, key points, action items, decisions, and risk profiles.
- **Project Discovery:** Automatic classification of Teams chats into workstreams with AI-generated project cards and documentation matching.
- **Centralized Tasks:** Unified view of all action items extracted from meetings with search and filtering.
- **Observability:** Standardized error tracing and logging across all server-side services.

Still lightweight or incomplete:

- Transcript analysis only works when Teams transcript data exists for that meeting.
- Background automation for transcript fetching is in the roadmap.

## Tech Stack

- **Framework:** Next.js 16.2.4 (App Router & Turbopack)
- **Runtime:** React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS v4 (with native CSS imports)
- **UI Components:** shadcn/ui + Radix UI
- **Auth:** NextAuth.js (JWT strategy)
- **API:** Microsoft Graph (Calendar, Chats, Meetings, Transcripts)
- **AI:** OpenAI SDK (compatible with Groq, OpenRouter, and standard OpenAI models)
- **Database:** Supabase (PostgreSQL)
- **Validation:** Zod

## App Areas

### Authentication

- Azure AD provider through `next-auth`
- Automatic access-token refresh using Microsoft OAuth token endpoint
- Protected dashboard routes via a centralized `proxy.ts` (Middleware)

### Projects & AI Analysis

- **Project Discovery:** Reads group/meeting chats to classify workstreams.
- **Robust Parsing:** Uses Zod schemas with custom normalizers to handle fuzzy AI outputs and maintain data integrity.
- **Knowledge Context:** Integrates local documentation to ground AI project summaries.
- **Centralized Versioning:** Uses `schema-versions.ts` to manage prompt iterations and cache invalidation.

### Meetings & Transcripts

- Fetches meetings from Microsoft Graph `me/calendarView`.
- Supports upcoming and historical date filters.
- Runs LLM-based transcript structuring into normalized relational tables.
- **Insights:** Summary, Key Points, Action Items, Decisions, and Risk Analysis.

### Tasks

- Centralized dashboard for all action items extracted from meetings.
- Relational join with meeting metadata (subject, date).
- Client-side search and filtering functionality.

## Maintenance & Code Quality

- **Code Cleanup:** Uses [`knip`](https://knip.dev/) to identify and remove unused exports, files, and dependencies.
- **Observability:** Centralized `logErrorTrace` utility for structured server-side error reporting.
- **Type Safety:** Strict TypeScript configuration with Zod-backed API contracts.

## Repository Structure

```text
AI Meeting Automation/
|-- documentation/
|-- frontend/
|   |-- src/
|   |   |-- app/                # Next.js 16 routes and layouts
|   |   |   |-- (protected)/    # Auth-protected routes
|   |   |-- components/         # Shared UI and layout components
|   |   |-- config/             # Constants and schema versions
|   |   |-- features/           # Feature-based modular logic (auth, meetings, projects, etc.)
|   |   |-- server/             # External service clients (Graph, OpenAI, Supabase)
|   |   |-- shared/             # Observability, utils, and global config
|   |   `-- proxy.ts            # Next.js 16 Middleware implementation
|   |-- knip.json               # Code cleanup configuration
|   |-- package.json
|   `-- tsconfig.json
|-- supabase/
|   `-- migrations/             # SQL migrations for relational schema
|-- package.json                # Root-level dev scripts
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20+
- npm
- Docker Desktop (for local Supabase)
- Azure AD App Registration (with Graph scopes for Calendar, Chats, and Meetings)
- OpenAI-compatible API Key

### Install

```bash
# Install dependencies from root
npm install
npm install --prefix frontend
```

### Environment Variables

Create `frontend/.env.local` using the keys defined in `frontend/src/shared/config/env.ts`.

```env
AZURE_CLIENT_ID=...
AZURE_TENANT_ID=...
MICROSOFT_CLIENT_SECRET=...
NEXTAUTH_SECRET=...

LLM_API_KEY=...
LLM_BASE_URL=...
LLM_MODEL_NAME=...

NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

### Run the App

```bash
# Start Supabase (requires Docker)
npx supabase start

# Start dev server from root
npm run dev
```

Then open `http://localhost:3000`.

## Documentation

- [`documentation/implementation.md`](./documentation/implementation.md)
- [`documentation/project_structure.md`](./documentation/project_structure.md)
- [`documentation/roadmap.md`](./documentation/roadmap.md)
- [`documentation/frontend-knowledge-base.md`](./documentation/frontend-knowledge-base.md)

