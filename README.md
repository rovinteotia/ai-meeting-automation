# AI Meeting Automation

AI Meeting Automation is a Next.js 16 workspace for Microsoft 365 users that brings together:

- Microsoft sign-in with Azure AD via `next-auth`
- Outlook calendar meeting retrieval through Microsoft Graph
- on-demand Teams transcript analysis with an OpenAI-compatible model
- AI-assisted project discovery from recent Teams chats
- Supabase-backed storage for project insights and transcript insights

The active app lives in [`frontend`](./frontend).

## Current Scope

Implemented right now:

- protected app shell with dashboard, calendar, projects, and settings routes
- Azure AD login with refresh-token based session renewal
- dashboard overview with live upcoming meeting count
- calendar browsing with date filters and Teams join links
- transcript insight generation with summary, speaker key points, action items, decisions, follow-ups, and risks
- Teams chat analysis to identify likely projects/workstreams
- Supabase persistence so analyzed projects and transcript insights can be reused
- route-level loading and error states

Still lightweight or incomplete:

- settings is mostly a placeholder page
- dashboard metrics are intentionally minimal
- transcript analysis only works when Teams transcript data exists for that meeting

## Tech Stack

- Next.js 16.2.4 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- shadcn/ui + Radix UI
- NextAuth.js
- Microsoft Graph API
- OpenAI SDK with OpenAI-compatible base URL support
- Supabase
- Zod

## App Areas

### Authentication

- Azure AD provider through `next-auth`
- JWT session strategy
- automatic access-token refresh using Microsoft OAuth token endpoint
- protected dashboard routes via shared session helpers

### Meetings

- fetches meetings from Microsoft Graph `me/calendarView`
- supports upcoming and historical date filters
- resolves Teams online meeting records from join URLs
- fetches transcript metadata and VTT transcript content
- runs LLM-based transcript structuring and stores the result in Supabase

Transcript insights currently include:

- summary
- speaker key points
- action items
- decision items
- follow-up activities
- risk analysis

### Projects

- reads named group/meeting chats from Microsoft Graph
- fetches recent messages and participant/member context
- sanitizes HTML chat content before analysis
- classifies chats into likely project/workstream signals
- stores analyzed project cards in Supabase and reuses them when source chat state has not changed

## Repository Structure

```text
AI Meeting Automation/
|-- documentation/
|-- frontend/
|   |-- src/
|   |   |-- app/                # App Router routes and layouts
|   |   |-- components/         # Shared UI, layout, and feedback components
|   |   |-- config/             # App constants
|   |   |-- features/           # Auth, dashboard, meetings, projects, settings
|   |   |-- server/             # API clients and server-only helpers
|   |   `-- shared/             # Shared env, utils, metadata, observability
|   |-- package.json
|   `-- tsconfig.json
|-- supabase/
|   |-- config.toml
|   `-- migrations/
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

Notes:

- `NEXTAUTH_SECRET` is required for session encryption/signing.
- `LLM_BASE_URL` is optional in code, but useful when pointing to OpenAI-compatible providers.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are required by the current persistence layer.
- `OBSERVABILITY_ENDPOINT` is optional and only used for forwarding request error events.

### Run Supabase Locally

From the repo root:

```bash
npx supabase start
```

This project already includes migrations for:

- `project_insights`
- `meeting_transcript_insights`

Supabase local defaults from [`supabase/config.toml`](./supabase/config.toml):

- API: `http://127.0.0.1:54321`
- DB: `54322`
- Studio: `http://127.0.0.1:54323`

### Run the Frontend

```bash
cd frontend
npm run dev
```

Then open `http://localhost:3000`.

## Important Routes

- `/login` - Microsoft sign-in page
- `/` - redirects to `/login` or `/dashboard` depending on session
- `/dashboard` - dashboard overview and upcoming meeting count
- `/calendar` - meeting browser with transcript analysis entrypoint
- `/projects` - AI-detected project/workstream gallery
- `/settings` - settings placeholder

## Important Files

- [`frontend/src/features/auth/server/auth-options.ts`](./frontend/src/features/auth/server/auth-options.ts) - Azure AD auth and token refresh logic
- [`frontend/src/features/meetings/server/meetings.service.ts`](./frontend/src/features/meetings/server/meetings.service.ts) - Microsoft Graph meeting and transcript API access
- [`frontend/src/features/meetings/server/transcript.action.ts`](./frontend/src/features/meetings/server/transcript.action.ts) - transcript analysis pipeline
- [`frontend/src/features/meetings/server/transcript-insight.store.ts`](./frontend/src/features/meetings/server/transcript-insight.store.ts) - Supabase storage for transcript insights
- [`frontend/src/features/projects/server/projects.service.ts`](./frontend/src/features/projects/server/projects.service.ts) - Teams chat discovery and project analysis flow
- [`frontend/src/features/projects/server/project-store.ts`](./frontend/src/features/projects/server/project-store.ts) - Supabase storage for project insights
- [`frontend/src/shared/config/env.ts`](./frontend/src/shared/config/env.ts) - runtime environment contract
- [`supabase/migrations/20260505190000_init_project_and_transcript_tables.sql`](./supabase/migrations/20260505190000_init_project_and_transcript_tables.sql) - base schema
- [`supabase/migrations/20260505194500_add_transcript_speaker_points_and_risks.sql`](./supabase/migrations/20260505194500_add_transcript_speaker_points_and_risks.sql) - transcript insight enrichment

## Scripts

From repo root:

```bash
npx supabase start
npx supabase stop
```

From `frontend/`:

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Limitations

- project detection quality depends on available Teams chat context and model output quality
- transcript insights are generated on demand, not automatically in the background
- only meetings with accessible Teams transcript data can be analyzed
- there is no separate backend service right now; the app logic runs inside the Next.js app

## Documentation

- [`documentation/frontend-knowledge-base.md`](./documentation/frontend-knowledge-base.md)
- [`documentation/implementation.md`](./documentation/implementation.md)
- [`documentation/project_structure.md`](./documentation/project_structure.md)
- [`documentation/roadmap.md`](./documentation/roadmap.md)
