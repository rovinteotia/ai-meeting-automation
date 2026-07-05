# Workspace.AI

Workspace.AI is a Microsoft 365-focused workspace built with Next.js. It brings meeting analysis, task tracking, OneDrive sync, and OneNote workspace management into a single app backed by Supabase and Microsoft Graph.

## Current Status

- Frontend runs directly from the project root as a Next.js 16 App Router application (`src/` directory).
- Protected product areas currently available are `calendar`, `dashboard`, `evaluation`, `feeds`, `notebook`, `onedrive`, `projects`, `risk-items`, and `tasks`.
- Tech Blog Feeds support adaptive cards and automated synchronization.
- Self-Evaluation feature integrates an AI chatbot for context-aware conversational insights.
- Authentication supports Microsoft Teams SSO via a tab integration.
- OneNote support includes notebook listing, notebook detail pages, section/page browsing, page creation/deletion, and in-app page editing.
- OneDrive support includes folder views, file content preview/editing, rename/delete actions, and the public `syncAllToOneDriveAction` workflow for meetings and tasks.
- Action Item tracking allows viewing and status updates for meeting follow-up tasks.
- Risk Items tracking allows tracking project risks, blocker severity, and status.
- Supabase is configured locally through the `supabase/` folder and SQL migrations.

## Tech Stack

- Next.js `16.2.4`
- React `19.2.4`
- TypeScript `5`
- Tailwind CSS `4`
- shadcn/ui + Radix UI
- NextAuth.js
- Supabase
- Microsoft Graph
- OpenAI SDK
- Vitest

## Repository Layout

```text
Workspace.AI/
|-- documentation/            # Product and architecture documentation
|-- frontend/                 # Next.js application
|   |-- src/
|   |   |-- app/              # App Router pages, layouts, route groups, API routes
|   |   |-- components/       # Shared UI primitives, Header, Sidebar, ClientAppShell, and barrel exports
|   |   |-- features/         # Feature modules: auth, dashboard, meetings, onedrive, onenote, projects, risk-items, tasks
|   |   |-- server/           # Shared server clients for Graph, OpenAI, Supabase
|   |   |-- shared/           # Cross-cutting config, metadata, observability, utilities
|   |   `-- types/            # Global type augmentations
|   |-- package.json
|   `-- next.config.ts
|-- supabase/                 # Supabase config and SQL migrations
|-- package.json              # Root helper scripts that delegate to frontend
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20+
- npm
- Docker Desktop
- Supabase CLI
- Azure AD app registration with Microsoft Graph permissions
- OpenAI-compatible API key

### Install Dependencies

```bash
npm install
npm install --prefix frontend
```

### Environment Variables

Create `frontend/.env.local`. The app validates runtime config in `frontend/src/shared/config/env.ts`.

Typical values include:

```env
AZURE_CLIENT_ID=...
AZURE_TENANT_ID=...
MICROSOFT_CLIENT_SECRET=...
NEXTAUTH_SECRET=...
LLM_API_KEY=...
LLM_BASE_URL=...
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

### Run Locally

1. Start Supabase:
   ```bash
   npx supabase start
   ```
2. Start the app from the repo root:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:3000`.

## Available Scripts

From the repo root:

- `npm run dev` - starts the frontend dev server
- `npm run build` - builds the frontend app
- `npm run start` - runs the production Next server
- `npm run lint` - runs frontend linting

From `frontend/`:

- `npm run dev` - `next dev --webpack`
- `npm run dev:turbo` - `next dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run test`
- `npm run test:watch`

## Current App Surface

- `/dashboard` for the main overview experience
- `/calendar` for meeting/calendar workflows
- `/evaluation` for the AI self-evaluation chatbot
- `/feeds` for tech blogs and internal feeds
- `/notebook` and `/notebook/[notebookId]` for OneNote browsing and editing
- `/onedrive` and `/onedrive/folder` for synced file management
- `/projects` and `/projects/[projectId]` for project discovery
- `/tasks` for extracted action-item tracking
- `/risk-items` for tracking project risks and blockers
- `/api/auth/[...nextauth]` for authentication
- `/api/onenote/...` for OneNote page and section operations

## Feature Entry Points

Features are modularized into internal sub-directories (`actions/`, `components/`, `lib/`, `server/`). They expose their functionality directly rather than through barrel exports to ensure strict client/server separation.

## Documentation

- [Project High-Level Overview](./documentation/ProjectHighLevelOverview.md)
- [Project Structure](./documentation/project_structure.md)
- [Frontend Design Notes](./documentation/frontend-design.md)
- [Frontend Knowledge Base](./documentation/frontend-knowledge-base.md)
- [Roadmap](./documentation/roadmap.md)
