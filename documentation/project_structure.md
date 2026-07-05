# Workspace.AI - Project Structure

This document reflects the current repository layout and the active frontend architecture in the workspace today.

## Repository Overview

```text
Workspace.AI/
|-- documentation/               # Product notes, architecture docs, screenshots, and videos
|   |-- Application Photos/
|   |-- Application Videos/
|   |-- ProjectHighLevelOverview.md
|   |-- frontend-design.md
|   |-- frontend-knowledge-base.md
|   |-- project_structure.md
|   `-- roadmap.md
|-- frontend/                    # Next.js 16 application
|-- supabase/                    # Local Supabase config, temp state, snippets, migrations
|-- package.json                 # Root scripts delegating to frontend
|-- package-lock.json
`-- README.md
```

## Frontend Overview

The product frontend lives in `frontend/` and is a Next.js `16.2.4` App Router app using React `19`, TypeScript, Tailwind CSS `4`, NextAuth, Supabase, Microsoft Graph, and the OpenAI SDK.

### Top-Level Frontend Files

```text
frontend/
|-- .env.example
|-- components.json
|-- eslint.config.mjs
|-- knip.json
|-- next.config.ts
|-- package.json
|-- postcss.config.mjs
|-- tsconfig.json
|-- vitest.config.ts
`-- src/
```

## `frontend/src`

```text
src/
|-- app/                         # Routes, layouts, route groups, API handlers
|-- components/                  # Shared UI and app-shell components
|-- features/                    # Feature modules
|-- server/                      # Shared server-side clients
|-- shared/                      # Shared config, metadata, observability, utilities
|-- types/                       # Global type declarations
|-- instrumentation.ts
`-- proxy.ts
```

## App Router Structure

```text
src/app/
|-- (protected)/                 # Authenticated app routes
|   |-- calendar/
|   |-- dashboard/
|   |-- notebook/
|   |-- onedrive/
|   |-- projects/
|   |-- risk-items/
|   |-- tasks/
|   |-- error.tsx
|   |-- layout.tsx
|   `-- loading.tsx
|-- api/
|   |-- auth/[...nextauth]/
|   `-- onenote/
|       |-- pages/[pageId]/
|       |-- sections/[sectionId]/
|       `-- sections/[sectionId]/pages/
|-- login/
|-- error.tsx
|-- favicon.ico
|-- globals.css
|-- layout.tsx
|-- not-found.tsx
`-- page.tsx
```

### Current Protected Routes

- `/calendar`
- `/dashboard`
- `/evaluation`
- `/feeds`
- `/notebook`
- `/notebook/[notebookId]`
- `/onedrive`
- `/onedrive/folder`
- `/projects`
- `/projects/[projectId]`
- `/risk-items`
- `/tasks`

### Current API Surface

- `api/auth/[...nextauth]` for authentication
- `api/chat`, `api/chat/analyze`, `api/chat/history` for self-evaluation chatbot
- `api/cron/feeds` for scheduled tech blog parsing
- `api/feeds` for tech blogs feed fetching
- `api/onenote/pages/[pageId]`
- `api/onenote/sections/[sectionId]`
- `api/onenote/sections/[sectionId]/pages`

## Shared Components

```text
src/components/
|-- feedback/                    # Loading, empty, inline error, full-screen status states, and barrel export
|-- layout/                      # Sidebar, Header, ClientAppShell, protected shell components, and barrel export
`-- ui/                          # Reusable UI primitives and barrel export
```

## Feature Modules

The application is organized primarily by feature. Each feature owns its UI, actions, server logic, and types where appropriate.

```text
src/features/
|-- auth/
|-- dashboard/
|-- evaluation/
|-- feeds/
|-- meetings/
|-- onedrive/
|-- onenote/
|-- projects/
|-- risk-items/
`-- tasks/
```

### Common Feature Pattern

Not every feature has every folder, but the active pattern is:

```text
features/<feature>/
|-- actions/                     # Server actions or mutation entrypoints
|-- components/                  # Feature UI
|-- hooks/                       # Client hooks when needed
|-- lib/                         # Feature-specific helpers and schemas
|-- server/                      # Feature data loaders and service integrations
`-- types.ts                     # Feature types
```

### OneNote Feature

The current OneNote module includes:

```text
src/features/onenote/
|-- actions/
|   |-- onenote-action-errors.ts
|   |-- onenote-notebook.action.ts
|   |-- onenote-page.action.ts
|   `-- onenote.action.ts
|-- components/
|   |-- CreatePageDialog.tsx
|   |-- DeletePageDialog.tsx
|   |-- EmptyNotebookState.tsx
|   |-- NotebookCard.tsx
|   |-- NotebookDetailsView.tsx
|   |-- NotebookDialogs.tsx
|   |-- NotebookWorkspaceView.tsx
|   |-- PageEditor.tsx
|   |-- PagesPanel.tsx
|   |-- SectionsPanel.tsx
|   `-- notebook-details.utils.ts
|-- hooks/
|   |-- useNotebookDetailsState.ts
|   `-- useNotebookWorkspaceActions.ts
|-- lib/
|   |-- notebook-routes.test.ts
|   |-- notebook-routes.ts
|   |-- onenote-detail-schema.ts
|   |-- onenote-notebook-schema.test.ts
|   |-- onenote-notebook-schema.ts
|   `-- onenote-parser.ts
|-- server/
|   |-- onenote-details-page.ts
|   |-- onenote-errors.ts
|   |-- onenote-mappers.ts
|   |-- onenote-notebook-service.ts
|   |-- onenote-page-service.ts
|   |-- onenote-page.ts
|   |-- onenote-runtime-cache.ts
|   |-- onenote-section-service.ts
|   `-- onenote-service.ts
`-- types.ts
```

This feature currently powers notebook listing, notebook detail pages, section/page navigation, page editing, and page creation/deletion flows.

### OneDrive Feature

The current OneDrive module includes:

```text
src/features/onedrive/
|-- actions/
|   |-- onedrive-meeting-sync.action.ts
|   |-- onedrive-task-sync.action.ts
|   `-- onedrive.action.ts
|-- components/
|   |-- FileContentSheet.tsx
|   |-- FolderCard.tsx
|   |-- OneDriveFolderDialogs.tsx
|   |-- OneDriveFolderView.tsx
|   |-- SelectedOneDriveFolderView.tsx
|   |-- SyncRunSummary.tsx
|   `-- onedrive-folder-utils.ts
|-- lib/
|   |-- folders.test.ts
|   `-- folders.ts
|-- server/
|   |-- onedrive-page.ts
|   |-- onedrive-service.ts
|   `-- onedrive-sync-store.ts
`-- types.ts
```

This feature currently handles folder views, file reading/updating, rename/delete actions, and sync operations for meetings and tasks.

### Feeds Feature

The current Feeds module includes:

```text
src/features/feeds/
|-- components/
|   |-- AdaptiveFeedCard.tsx
|   |-- AdaptiveFeedCardSkeleton.tsx
|   |-- AdaptiveFeedsList.tsx
|   `-- HeaderSearch.tsx
`-- types/
    `-- index.ts
```

This feature integrates RSS/XML blog feeds (like Microsoft Teams tech blogs) into an adaptive masonry grid.

### Evaluation Feature

The current Evaluation module includes:

```text
src/features/evaluation/
|-- components/
|   |-- ChatHistorySidebar.tsx
|   |-- ChatMessageList.tsx
|   `-- SelfEvaluationChat.tsx
`-- EvaluationPage.tsx
```

This feature powers an AI self-evaluation chatbot allowing users to analyze past interactions, review feedback, and track conversational history via Supabase.

### Dashboard Feature

The current Dashboard module includes:

```text
src/features/dashboard/
|-- components/
|   |-- ActionItemsPreview.tsx
|   |-- AlertBanner.tsx
|   |-- AnalysedMeetingCard.tsx
|   |-- AnalysedMeetings.tsx
|   |-- DashboardView.tsx
|   |-- KpiCard.tsx
|   |-- RiskList.tsx
|   |-- UnprocessedMeetings.tsx
|   `-- UpcomingMeetings.tsx
|-- lib/
|   `-- dashboard-utils.ts
|-- server/
|   |-- dashboard-db-service.ts
|   |-- dashboard-graph-service.ts
|   |-- dashboard-page.ts
|   |-- dashboard-service.ts
|   `-- dashboard-tasks-service.ts
`-- types.ts
```

This feature provides an overview of action items, risks, and meeting analyses.

### Meetings Feature

The current Meetings module includes:

```text
src/features/meetings/
|-- actions/
|   `-- transcript.action.ts
|-- components/
|   |-- CalendarLoadingView.tsx
|   |-- CalendarView.tsx
|   |-- DateFilterClient.tsx
|   |-- MeetingCardClient.tsx
|   |-- MeetingList.tsx
|   |-- TranscriptDialog.tsx
|   |-- TranscriptDialogHelpers.tsx
|   `-- TranscriptSummaryTab.tsx
|-- lib/
|   |-- date-filters.ts
|   |-- meeting-time.ts
|   |-- raw-transcript.ts
|   |-- transcript-fallback.ts
|   |-- transcript-filenames.ts
|   |-- transcript-insight-normalization.test.ts
|   |-- transcript-insight-normalization.ts
|   |-- transcript-insight-schema.ts
|   `-- transcript-insight-string-utils.ts
|-- server/
|   |-- calendar-page.ts
|   |-- meetings-service.ts
|   |-- transcript-ai-parser.ts
|   |-- transcript-ai-prompts.ts
|   |-- transcript-ai-provider.ts
|   |-- transcript-db.ts
|   |-- transcript-fetcher.ts
|   |-- transcript-insight-mappers.ts
|   |-- transcript-insight-store.ts
|   `-- transcript-service.ts
`-- types.ts
```

This feature powers Microsoft Teams transcript integration, meeting date filtering, AI meeting transcript analysis (powered by OpenAI / Cerebras API and Llama model), transcript insight extraction, and calendar-page visualization.

### Projects Feature

The current Projects module includes:

```text
src/features/projects/
|-- components/
|   |-- ProjectDetailsView.tsx
|   |-- ProjectsGallery.tsx
|   |-- ProjectsLoadingView.tsx
|   `-- ProjectsView.tsx
|-- lib/
|   |-- project-aggregator-utils.ts
|   |-- project-aggregator.test.ts
|   |-- project-aggregator.ts
|   |-- project-normalizer.ts
|   |-- project-routes.test.ts
|   |-- project-routes.ts
|   |-- project-view.ts
|   `-- project.schemas.ts
|-- server/
|   |-- ai/
|   |   |-- classifier.service.ts
|   |   |-- prompt.ts
|   |   `-- schema.ts
|   |-- analysis/
|   |   |-- heuristic.service.ts
|   |   `-- knowledge.service.ts
|   |-- data/
|   |   |-- cache.ts
|   |   `-- store.ts
|   |-- graph/
|   |   |-- participants.ts
|   |   |-- sanitizer.ts
|   |   `-- service.ts
|   |-- project-details-page.ts
|   |-- projects-analyzer.ts
|   |-- projects-cache-resolver.ts
|   |-- projects-page.ts
|   `-- projects-service.ts
`-- types.ts
```

This feature powers project discovery, categorization via AI classification heuristics, Microsoft Graph integration for chat mapping, and detailed project views.

### Tasks Feature

The current Tasks module includes:

```text
src/features/tasks/
|-- actions/
|   `-- tasks.action.ts
|-- components/
|   |-- TaskEditDialog.tsx
|   |-- TaskList.tsx
|   `-- TasksView.tsx
|-- lib/
|   |-- task-assignee.test.ts
|   |-- task-assignee.ts
|   `-- task-list-utils.tsx
|-- server/
|   |-- tasks-page.ts
|   `-- tasks-service.ts
`-- types.ts
```

This feature handles tracking, displaying, and updating the status of AI-extracted meeting action items and assignees.

### Risk Items Feature

The current Risk Items module includes:

```text
src/features/risk-items/
|-- actions/
|   `-- risk-items.action.ts
|-- components/
|   |-- RiskEditDialog.tsx
|   |-- RiskItemsList.tsx
|   `-- RiskItemsView.tsx
|-- lib/
|   |-- risk-assignee.ts
|   `-- risk-items-utils.tsx
|-- server/
|   |-- risk-items-page.ts
|   `-- risk-items-service.ts
`-- types.ts
```

This feature enables tracking and mitigating risks and blockers identified during AI meeting transcript analysis.

## Server Infrastructure

Shared server-side integrations are kept in `src/server/clients`:

```text
src/server/
`-- clients/
    |-- graph-client.ts
    |-- openai-client.ts
    `-- supabase-admin.ts
```

- `graph-client.ts` centralizes Microsoft Graph access and retry/error behavior.
- `openai-client.ts` configures AI provider access.
- `supabase-admin.ts` provides privileged database access for server-side workflows.

## Shared Cross-Cutting Code

```text
src/shared/
|-- config/
|   |-- constants.ts
|   |-- env.ts
|   `-- schema-versions.ts
|-- metadata/
|   `-- create-page-metadata.ts
|-- observability/
|   |-- error-trace.ts
|   |-- observability-reporting.ts
|   `-- request-error.ts
`-- utils/
    |-- cn.ts
    |-- person.ts
    |-- run-with-concurrency.ts
    |-- run-with-concurrency.test.ts
    |-- transcript-markdown.ts
    `-- transcript.ts
```

These folders hold repo-wide concerns such as environment validation, app constants, page metadata, error reporting, concurrency helpers, and transcript formatting/parsing utilities.

## Global Types

```text
src/types/
`-- next-auth.d.ts
```

This folder currently contains the NextAuth type augmentation used across the app.

## Supabase Structure

```text
supabase/
|-- .branches/
|-- .temp/
|-- migrations/
|   |-- 20260505190000_init_project_and_...
|   |-- 20260505194500_add_transcript_spe...
|   |-- 20260506113945_normalize_transcri...
|   |-- 20260506115705_convert_ids_to_seq...
|   `-- 20260506121614_reorder_columns.sql
|-- snippets/
|-- .gitignore
`-- config.toml
```

The migration history shows the current backend emphasis on transcript schema evolution and normalized relational storage.

## Scripts

### Root `package.json`

- `npm run dev` -> runs the frontend dev server from the repo root
- `npm run build`
- `npm run start`
- `npm run lint`

### Frontend `package.json`

- `npm run dev` -> `next dev --webpack`
- `npm run dev:turbo` -> `next dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run test`
- `npm run test:watch`

## Notes on the Current Architecture

- The repo is feature-first rather than layer-first.
- App Router pages are thin entrypoints that delegate to feature components, actions, and server loaders directly.
- OneNote currently has the most explicit internal modularization, including client hooks, detail schemas, and runtime caching.
- OneDrive and OneNote both expose server-side services plus UI views, keeping Graph-facing code out of route files.
- Shared infrastructure is intentionally small: most domain behavior lives under `src/features`.

*Updated: 2026-06-23*
