# AI Meeting Automation

AI Meeting Automation is a Next.js 16 dashboard for Microsoft 365 users that combines:

- Microsoft sign-in with Azure AD
- Outlook calendar meeting retrieval via Microsoft Graph
- Teams transcript lookup and AI summarization
- AI-based project/workstream detection from Teams group chats
- a local SQLite cache for project insights

The active application lives in [`frontend`](./frontend).

## Current Status

The project is currently in an active MVP stage.

Implemented today:

- Microsoft login with `next-auth` + Azure AD
- protected dashboard shell with sidebar navigation
- dashboard overview page
- calendar page with meeting filters
- meeting cards with join links
- on-demand Teams transcript analysis using an OpenAI-compatible LLM
- projects page that detects likely projects from recent Teams group chats
- SQLite-backed caching for analyzed project insights
- route-level loading and error states
- request error reporting hook for future observability integration

Partially implemented or placeholder screens:

- settings page
- some dashboard stats are still static placeholder values

## Tech Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- shadcn/ui + Radix UI
- NextAuth.js
- Microsoft Graph API
- OpenAI-compatible chat completions API
- better-sqlite3
- Zod

## App Areas

### Authentication

- Microsoft/Azure AD sign-in
- JWT session strategy
- access token refresh flow
- middleware-protected dashboard routes

### Meetings

- fetches calendar events from Microsoft Graph `/me/calendarView`
- supports upcoming, previous week, previous month, previous year, and custom date filters
- exposes join links for online meetings
- fetches Teams transcripts when available
- cleans transcript text and sends it to the configured LLM for structured meeting summaries

### Projects

- reads named Teams group chats
- fetches recent messages
- sanitizes message HTML/content
- classifies chats as project/workstream vs non-project
- stores analyzed results in local SQLite so unchanged chats are not repeatedly reprocessed

## Repository Structure

```text
AI Meeting Automation/
|-- documentation/
|   |-- frontend-knowledge-base.md
|   |-- implementation.md
|   |-- project_structure.md
|   `-- roadmap.md
|
|-- frontend/
|   |-- data/                          # SQLite cache files
|   |-- src/
|   |   |-- app/                       # Next.js App Router pages/layouts
|   |   |-- components/                # Shared UI + layout components
|   |   |-- config/                    # Constants
|   |   |-- features/                  # Auth, meetings, projects domains
|   |   |-- lib/                       # Shared helpers and env validation
|   |   |-- server/                    # Integrations and observability helpers
|   |   |-- instrumentation.ts
|   |   `-- proxy.ts
|   |-- package.json
|   `-- .env.example
|
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 18+ or newer
- npm
- an Azure AD / Microsoft Entra app registration
- Microsoft Graph permissions for calendar, chat, online meetings, and transcripts
- an OpenAI-compatible LLM endpoint and API key

### Install

```bash
git clone <your-repo-url>
cd "AI Meeting Automation/frontend"
npm install
```

### Environment Variables

Create `frontend/.env.local` based on [`frontend/.env.example`](./frontend/.env.example).

Required values:

```env
# App
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-with-openssl-rand-base64-32

# Azure AD / Microsoft Identity
AZURE_CLIENT_ID=your-azure-client-id
AZURE_TENANT_ID=your-azure-tenant-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret

# LLM / OpenAI-compatible API
LLM_BASE_URL=https://api.example.com/v1
LLM_API_KEY=your-llm-api-key
LLM_MODEL_NAME=your-model-name

# Optional observability forwarding endpoint
OBSERVABILITY_ENDPOINT=
```

Notes:

- `NEXTAUTH_SECRET` is required by NextAuth.
- `LLM_BASE_URL` can point to OpenAI or any compatible provider.
- transcript summaries and project detection both depend on the configured LLM.
- project insight cache is stored in `frontend/data/project-insights.sqlite`.

### Run the App

```bash
cd frontend
npm run dev
```

Then open `http://localhost:3000`.

## Important Routes

- `/login` - Microsoft sign-in page
- `/` - redirects to `/dashboard`
- `/dashboard` - dashboard overview
- `/calendar` - meeting browser and transcript access
- `/projects` - AI-detected project/workstream gallery
- `/settings` - placeholder page

## Key Project Files

- [`frontend/src/features/auth/server/auth-options.ts`](./frontend/src/features/auth/server/auth-options.ts) - Azure AD auth and token refresh
- [`frontend/src/app/(protected)/calendar/page.tsx`](./frontend/src/app/(protected)/calendar/page.tsx) - meetings page
- [`frontend/src/app/(protected)/projects/page.tsx`](./frontend/src/app/(protected)/projects/page.tsx) - projects page
- [`frontend/src/features/meetings/server/transcript.action.ts`](./frontend/src/features/meetings/server/transcript.action.ts) - transcript summarization action
- [`frontend/src/features/auth/server/dashboard-auth.ts`](./frontend/src/features/auth/server/dashboard-auth.ts) - protected session helper
- [`frontend/src/features/meetings/server/meetings.service.ts`](./frontend/src/features/meetings/server/meetings.service.ts) - Graph meeting/transcript API layer
- [`frontend/src/features/projects/server/projects.service.ts`](./frontend/src/features/projects/server/projects.service.ts) - Teams chat to project pipeline
- [`frontend/src/features/projects/server/project-ai.service.ts`](./frontend/src/features/projects/server/project-ai.service.ts) - LLM classification logic
- [`documentation/frontend-knowledge-base.md`](./documentation/frontend-knowledge-base.md) - detailed file-by-file explanation

## Current Limitations

- transcript analysis only works when Teams transcripts actually exist for that meeting
- settings experience is not built yet
- dashboard stats are partly mocked
- project detection depends on LLM quality and available chat context
- the app currently centers on a single local frontend app; no separate backend service exists yet

## Documentation

- [`documentation/frontend-knowledge-base.md`](./documentation/frontend-knowledge-base.md)
- [`documentation/implementation.md`](./documentation/implementation.md)
- [`documentation/project_structure.md`](./documentation/project_structure.md)
- [`documentation/roadmap.md`](./documentation/roadmap.md)

## Scripts

From `frontend/`:

```bash
npm run dev
npm run build
npm run start
npm run lint
```
