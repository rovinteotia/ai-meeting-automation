# Workspace.AI

Workspace.AI is a Microsoft 365-focused workspace built with Next.js. It brings AI-assisted meeting analysis, task and risk tracking, OneDrive sync, OneNote workspace management, tech feeds, and self-evaluation chat into a single app backed by MongoDB and Microsoft Graph.

## Current Status

- The app runs from the project root as a Next.js 16 App Router application in `src/`.
- Protected product routes currently available in the App Router are `feeds`, `projects`, `tasks`, `notebook`, `notebook/[notebookId]`, `onedrive/folder`, and `evaluation`.
- The root route sends authenticated users to `/feeds` and unauthenticated users to `/login`.
- Tech Blog Feeds support adaptive cards, feed fetching, and scheduled synchronization.
- Self-Evaluation includes an AI chatbot with MongoDB-backed chat sessions and history.
- Authentication supports Microsoft Teams SSO through the Teams app callback flow.
- OneNote support includes notebook listing, notebook detail pages, section/page browsing, notebook/page/section operations, in-app page editing, runtime caching, and automated weekly transcript synchronization.
- OneDrive support includes folder views, file content preview/editing, rename/delete actions, and sync workflows for meetings and tasks.
- Tasks and risk items are managed together from `/tasks`.
- Weekly meeting sync fetches Microsoft Graph calendar events, groups eligible meetings, summarizes transcripts with an LLM, stores weekly summaries in MongoDB (and syncs to OneNote), and can run through `/api/cron/weekly`.
- MongoDB is the primary database with Mongoose schemas and models located under `src/server/models/`.

## Tech Stack

- Next.js `16.2.4`
- React `19.2.4`
- TypeScript `5`
- Tailwind CSS `4`
- shadcn/ui + Radix UI
- NextAuth.js
- MongoDB + Mongoose
- Microsoft Graph
- OpenAI / AI SDK
- Vitest

## Repository Layout

```text
Workspace.AI/
|-- documentation/            # Product and architecture documentation, screenshots, videos
|-- prompts/                  # YAML prompt templates for meetings, projects, and docs
|-- public/                   # Static app assets
|-- scripts/                  # Local cron and cron-test helpers
|-- src/
|   |-- app/                  # App Router pages, route groups, actions, API routes
|   |-- components/           # Shared UI, feedback states, and layout shell
|   |-- features/             # Feature modules: auth, evaluation, feeds, meetings, onedrive, onenote, projects, risk-items, tasks
|   |-- hooks/                # Shared client hooks
|   |-- lib/                  # Shared helpers, prompt constants, and utilities
|   |-- server/               # Shared Graph, OpenAI clients, Mongoose models
|   |-- shared/               # Cross-cutting config, metadata, observability, store, utilities
|   `-- types/                # Global type declarations
|-- teams-app/                # Microsoft Teams app manifest and icons
|-- vitest-mocks/             # Vitest module mocks
|-- package.json
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20+
- npm
- Docker Desktop
- Docker Desktop (optional, for local MongoDB container)
- MongoDB instance (local or MongoDB Atlas connection)
- Azure AD app registration with Microsoft Graph permissions
- OpenAI-compatible API key

### Install Dependencies

```bash
npm install
```

### Environment Variables

Create `.env.local` in the project root. The app validates runtime config in `src/shared/config/env.ts`.

Typical values include:

```env
AZURE_CLIENT_ID=...
AZURE_TENANT_ID=...
MICROSOFT_CLIENT_SECRET=...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=http://localhost:3000
LLM_API_KEY=...
LLM_BASE_URL=...
MONGODB_URI=mongodb://localhost:27017/workspace-ai
CRON_SECRET=...
```

### Run Locally

1. Start MongoDB:
   - Ensure your local MongoDB daemon is running, or that your remote connection URI in `MONGODB_URI` is active.
2. Start the Next.js app:
   - For dev mode: `npm run dev`
3. Open `http://localhost:3000`.

### Weekly Cron Locally

The weekly transcript sync endpoint is `GET /api/cron/weekly`. For local scheduling, run this in a separate terminal while the app is running:

```bash
npm run cron:weekly
```

## Available Scripts

- `npm run dev` - starts the Next.js dev server with webpack
- `npm run dev:turbo` - starts the Next.js dev server with Turbopack
- `npm run build` - builds the app
- `npm run start` - runs the production Next.js server
- `npm run lint` - runs ESLint
- `npm run test` - runs Vitest once
- `npm run test:watch` - runs Vitest in watch mode
- `npm run cron:weekly` - starts the local weekly sync scheduler

## Current App Surface

- `/feeds` for tech blogs and internal feeds
- `/projects` and `/projects/[projectId]` for project discovery and details
- `/tasks` for action-item and risk-item tracking
- `/notebook` and `/notebook/[notebookId]` for OneNote browsing and editing
- `/onedrive/folder` for synced OneDrive file management
- `/evaluation` for the AI self-evaluation chatbot
- `/login` and `/auth/teams-callback` for authentication flows
- `/api/auth/[...nextauth]` for authentication
- `/api/chat`, `/api/chat/analyze`, and `/api/chat/history` for self-evaluation chat
- `/api/cron/feeds` and `/api/cron/weekly` for scheduled work
- `/api/feeds` for feed fetching
- `/api/onenote/...` for notebook, section, and page operations
- `/api/webhooks` for external event subscriptions

## Feature Entry Points

Features are modularized into internal sub-directories such as `actions/`, `components/`, `hooks/`, `lib/`, and `server/`. Route files stay thin and delegate to feature-owned loaders, services, actions, and UI.

The meetings feature is currently server-heavy: it owns calendar loading, transcript fetching, LLM parsing, transcript eligibility, weekly range and boundary helpers, weekly/monthly aggregation, OneNote sync orchestration, and sync logging.


## Documentation

- [Project High-Level Overview](./documentation/ProjectHighLevelOverview.md)
- [Project Structure](./documentation/project_structure.md)
- [Frontend Design Notes](./documentation/frontend-design.md)
- [Frontend Knowledge Base](./documentation/frontend-knowledge-base.md)
- [Roadmap](./documentation/roadmap.md)
