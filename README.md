# AI Meeting Automation

AI Meeting Automation is a Next.js workspace for Microsoft 365 users that centralizes meeting management, transcript analysis, and task tracking.

## Features

- **Microsoft 365 Integration:** Secure sign-in via Azure AD and automated Outlook calendar retrieval.
- **Transcript Analysis:** Converts raw Teams transcripts into structured summaries, action items, decisions, and risk profiles using AI.
- **OneDrive Storage:** Automatically exports and syncs analyzed meeting insights to OneDrive as Markdown files.
- **Project Discovery:** AI-driven classification of Teams chats into workstreams and projects.
- **OneNote Integration:** Browse, create, and manage collaborative notebooks, sections, and pages directly from the app, backed by a robust runtime caching layer.
- **Task Management:** Unified dashboard for tracking action items extracted from meetings.
- **Interactive Workspace:** Preview and edit synced OneDrive files directly within the application.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS & shadcn/ui
- **Database:** Supabase (PostgreSQL)
- **APIs:** Microsoft Graph (Calendar, OneDrive, Teams)
- **AI:** OpenAI SDK (compatible with various LLM providers)
- **Auth:** NextAuth.js

## Repository Structure

```text
AI Meeting Automation/
|-- frontend/
|   |-- src/
|   |   |-- app/                # Next.js routes and layouts
|   |   |-- components/         # Shared UI components
|   |   |-- features/           # Modular logic (Auth, Dashboard, Meetings, OneDrive, OneNote, Projects, Tasks)
|   |   |-- server/             # External service clients (Supabase, Graph, OpenAI) and caching
|   |   `-- shared/             # Global utilities, config, observability, and metadata
|-- supabase/
|   `-- migrations/             # Database schema and migrations
|-- package.json                # Root-level scripts
`-- README.md
```

## Local Setup

### Prerequisites

- Node.js 20+
- Docker Desktop (for local Supabase)
- Azure AD App Registration (Graph scopes: `openid`, `profile`, `email`, `offline_access`, `User.Read`, `Chat.Read`, `OnlineMeetings.Read`, `OnlineMeetingTranscript.Read.All`, `Calendars.Read`, `Notes.ReadWrite`, `Files.ReadWrite`)
- OpenAI-compatible API Key

### Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
   npm install --prefix frontend
   ```

2. Configure environment variables in `frontend/.env.local`:
   ```env
   AZURE_CLIENT_ID=...
   AZURE_TENANT_ID=...
   MICROSOFT_CLIENT_SECRET=...
   NEXTAUTH_SECRET=...
   LLM_API_KEY=...
   LLM_BASE_URL=...
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

### Running the Project

1. Start the local Supabase services:
   ```bash
   npx supabase start
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Documentation

- [Project High-Level Overview](./documentation/ProjectHighLevelOverview.md)
- [Project Structure](./documentation/project_structure.md)
- [Roadmap](./documentation/roadmap.md)
