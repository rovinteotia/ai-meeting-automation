# AI Meeting Automation

AI Meeting Automation is a Next.js 16 workspace for Microsoft 365 users that brings together:

- Microsoft sign-in with Azure AD via `next-auth`
- Outlook calendar meeting retrieval through Microsoft Graph
- on-demand Teams transcript analysis with an OpenAI-compatible model
- AI-assisted project discovery from recent Teams chats
- Centralized task management for meeting action items
- Supabase-backed storage with a normalized relational schema for insights

The active app lives in [`frontend`](./frontend).

## Current Scope

Implemented right now:

- protected app shell with dashboard, calendar, projects, and tasks routes
- Azure AD login with refresh-token based session renewal
- dashboard overview with dynamic KPIs, risk distribution charts, and upcoming meeting lists
- calendar browsing with date filters and Teams join links
- transcript insight generation with summary, key points, action items, decisions, and risk analysis
- relational storage for insights (action items, decisions, risks) with cross-meeting aggregation
- Teams chat analysis to identify likely projects/workstreams
- Supabase persistence with automatic primary key sequences and revalidated project context
- route-level loading and error states using Next.js 15+ patterns

Still lightweight or incomplete:

- transcript analysis only works when Teams transcript data exists for that meeting
- background automation for transcript fetching is still in the roadmap

## Tech Stack

- Next.js 16.2.4 App Router
- React 19
- TypeScript
- Tailwind CSS v4 (with @tailwindcss/postcss)
- shadcn/ui + Radix UI
- Lucide React & Sonner
- NextAuth.js
- Microsoft Graph API
- OpenAI SDK with OpenAI-compatible base URL support
- Supabase (PostgreSQL)
- Zod

## App Areas

### Authentication

- Azure AD provider through `next-auth`
- JWT session strategy
- automatic access-token refresh using Microsoft OAuth token endpoint
- protected dashboard routes via shared session helpers

### Dashboard

- Dynamic metrics for total action items and pending risks
- Risk Severity Distribution chart (vertical bar chart)
- Integrated "Upcoming Meetings" list with quick join links
- Real-time data fetching from Supabase and Microsoft Graph

### Meetings

- fetches meetings from Microsoft Graph `me/calendarView`
- supports upcoming and historical date filters
- resolves Teams online meeting records from join URLs
- fetches transcript metadata and VTT transcript content
- runs LLM-based transcript structuring and stores the result in normalized relational tables

Transcript insights currently include:

- summary
- key points
- action items (stored in `meeting_action_items`)
- decision items (stored in `meeting_decisions`)
- risk analysis (stored in `meeting_risks`)

### Tasks

- centralized dashboard for all action items extracted from meetings
- relational join with meeting metadata (subject, date)
- client-side search and filtering functionality
- clean, monochrome card-based grid layout

### Projects

- reads named group/meeting chats from Microsoft Graph
- fetches recent messages and participant/member context
- classifies chats into likely project/workstream signals
- stores analyzed project cards in Supabase and reuses them when source chat state has not changed

## Repository Structure

```text
AI Meeting Automation/
|-- documentation/
|-- frontend/
|   |-- src/
|   |   |-- app/                # App Router routes and layouts (Next.js 15+ style)
|   |   |   |-- (protected)/    # Protected routes: dashboard, calendar, projects, tasks
|   |   |   `-- api/            # API route handlers
|   |   |-- components/         # Shared UI, layout, and feedback components
|   |   |-- config/             # App constants
|   |   |-- features/           # Feature-based modules (auth, dashboard, meetings, projects, tasks)
|   |   |-- server/             # API clients and server-only helpers
|   |   `-- shared/             # Shared env, utils, metadata, observability
|   |-- package.json
|   `-- tsconfig.json
|-- supabase/
|   |-- config.toml
|   `-- migrations/             # SQL migrations for relational schema
|-- package.json                # Supabase CLI dependency
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20+
- npm
- Docker Desktop running locally for Supabase CLI
- a Microsoft Entra / Azure AD app registration
- Microsoft Graph permissions for calendar, chats, online meetings, and transcripts
- a Supabase project or local Supabase stack
- an OpenAI-compatible API key and model

### Install

```bash
npm install
cd frontend
npm install
```

### Environment Variables

Create `frontend/.env.local` with the values used by [`frontend/src/shared/config/env.ts`](./frontend/src/shared/config/env.ts).

```env
AZURE_CLIENT_ID=your-azure-client-id
AZURE_TENANT_ID=your-azure-tenant-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret
NEXTAUTH_SECRET=generate-a-long-random-secret

LLM_API_KEY=your-llm-api-key
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL_NAME=gpt-4.1-mini

NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

OBSERVABILITY_ENDPOINT=
```

### Run Supabase Locally

From the repo root:

```bash
npx supabase start
```

This project includes migrations for:

- `project_insights`
- `meeting_transcript_insights`
- `meeting_action_items`
- `meeting_decisions`
- `meeting_risks`

### Run the Frontend

```bash
cd frontend
npm run dev
```

Then open `http://localhost:3000`.

## Important Routes

- `/login` - Microsoft sign-in page
- `/` - redirects to `/login` or `/dashboard` depending on session
- `/dashboard` - dashboard overview with dynamic KPIs
- `/calendar` - meeting browser with transcript analysis entrypoint
- `/projects` - AI-detected project/workstream gallery
- `/tasks` - centralized task management dashboard

## Important Files

- [`frontend/src/features/auth/server/auth-options.ts`](./frontend/src/features/auth/server/auth-options.ts) - Azure AD auth and token refresh logic
- [`frontend/src/features/meetings/server/meetings.service.ts`](./frontend/src/features/meetings/server/meetings.service.ts) - Microsoft Graph meeting and transcript API access
- [`frontend/src/features/tasks/server/tasks.service.ts`](./frontend/src/features/tasks/server/tasks.service.ts) - action item aggregation service
- [`frontend/src/features/projects/server/projects.service.ts`](./frontend/src/features/projects/server/projects.service.ts) - Teams chat discovery and project analysis flow
- [`frontend/src/shared/config/env.ts`](./frontend/src/shared/config/env.ts) - runtime environment contract
- [`supabase/migrations/20260506113945_normalize_transcript_insights.sql`](./supabase/migrations/20260506113945_normalize_transcript_insights.sql) - relational schema migration
- [`supabase/migrations/20260506121614_reorder_columns.sql`](./supabase/migrations/20260506121614_reorder_columns.sql) - column standardization

## Limitations

- project detection quality depends on available Teams chat context and model output quality
- transcript insights are generated on demand, though project revalidation happens in the background
- only meetings with accessible Teams transcript data can be analyzed
- there is no separate backend service right now; the app logic runs inside the Next.js app

## Documentation

- [`documentation/frontend-knowledge-base.md`](./documentation/frontend-knowledge-base.md)
- [`documentation/implementation.md`](./documentation/implementation.md)
- [`documentation/project_structure.md`](./documentation/project_structure.md)
- [`documentation/roadmap.md`](./documentation/roadmap.md)
