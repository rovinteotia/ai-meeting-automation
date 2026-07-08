# Workspace.AI - Project Structure

This document reflects the current repository layout and active frontend architecture in the workspace.

## Repository Overview

```text
Workspace.AI/
|-- documentation/               # Product notes, architecture docs, screenshots, and videos
|   |-- Application Photos/
|   |-- Application Videos/
|   |-- ProjectHighLevelOverview.md
|   |-- chatbot_roadmap.md
|   |-- frontend-design.md
|   |-- frontend-knowledge-base.md
|   |-- project_structure.md
|   `-- roadmap.md
|-- prompts/                     # YAML prompt templates and prompt docs
|   |-- meetings/
|   |-- projects/
|   `-- README.md
|-- public/                      # Static app assets
|-- scripts/                     # Local cron and cron setup helpers
|-- src/                         # Next.js 16 App Router application
|-- supabase/                    # Local Supabase config and migrations
|-- teams-app/                   # Microsoft Teams app manifest, icons, and zip
|-- package.json
|-- package-lock.json
|-- next.config.ts
|-- tsconfig.json
|-- vitest.config.ts
`-- README.md
```

The app now runs directly from the repository root. There is no separate `frontend/` package.

## Root App Files

```text
Workspace.AI/
|-- components.json
|-- eslint.config.mjs
|-- next-env.d.ts
|-- next.config.ts
|-- package.json
|-- postcss.config.mjs
|-- schema.json
|-- tsconfig.json
|-- vercel.json
`-- vitest.config.ts
```

The root `package.json` owns the Next.js, lint, test, build, and local weekly cron scripts.

## `src` Overview

```text
src/
|-- app/                         # Routes, route groups, API handlers, app actions
|-- components/                  # Shared UI, feedback states, and layout shell
|-- features/                    # Feature modules
|-- hooks/                       # Shared client hooks
|-- lib/                         # Legacy/shared helpers and prompt constants
|-- server/                      # Shared server-side clients
|-- shared/                      # Shared config, metadata, observability, store, utilities
|-- types/                       # Global type declarations
|-- instrumentation.ts
`-- proxy.ts
```

## App Router Structure

```text
src/app/
|-- (protected)/
|   |-- evaluation/
|   |-- feeds/
|   |-- notebook/
|   |   `-- [notebookId]/
|   |-- onedrive/
|   |   `-- folder/
|   |-- projects/
|   |   `-- [projectId]/
|   |-- tasks/
|   |-- error.tsx
|   `-- layout.tsx
|-- actions/
|-- api/
|   |-- auth/[...nextauth]/
|   |-- chat/
|   |   |-- analyze/
|   |   `-- history/
|   |-- cron/
|   |   |-- feeds/
|   |   `-- weekly/
|   |-- feeds/
|   |-- onenote/
|   |   |-- notebooks/
|   |   |-- pages/
|   |   |   `-- [pageId]/
|   |   `-- sections/
|   |       `-- [sectionId]/
|   |           `-- pages/
|   `-- webhooks/
|-- auth/
|   `-- teams-callback/
|-- login/
|-- error.tsx
|-- globals.css
|-- layout.tsx
|-- not-found.tsx
`-- page.tsx
```

### Current Protected Routes

- `/feeds`
- `/projects`
- `/projects/[projectId]`
- `/tasks`
- `/notebook`
- `/notebook/[notebookId]`
- `/onedrive/folder`
- `/evaluation`

The root page redirects authenticated users to `/feeds`. `/onedrive` redirects to the folder view. Dashboard, calendar, meetings, and risk-items modules still exist under `src/features`, but they are not mounted as standalone protected routes in the current App Router tree. Risk items are displayed through `/tasks`.

### Current API Surface

- `api/auth/[...nextauth]` for NextAuth authentication
- `api/chat`, `api/chat/analyze`, `api/chat/history` for the self-evaluation chatbot
- `api/cron/feeds` for scheduled tech blog parsing
- `api/cron/weekly` for weekly meeting transcript aggregation and OneNote synchronization
- `api/feeds` for feed fetching
- `api/onenote/notebooks` for notebook operations
- `api/onenote/pages` and `api/onenote/pages/[pageId]` for page operations
- `api/onenote/sections/[sectionId]`
- `api/onenote/sections/[sectionId]/pages`
- `api/webhooks` for external event subscriptions

## Shared Components

```text
src/components/
|-- feedback/                    # Loading, empty, inline error, and full-screen status states
|-- layout/                      # Sidebar, header, breadcrumbs, Teams initializer, protected shell
`-- ui/                          # Reusable shadcn/Radix-style UI primitives
```

## Shared Hooks

```text
src/hooks/
|-- use-mobile.ts
|-- useNotifications.ts
|-- useRelativeTimeTicker.ts
`-- useTeamsFramework.ts
```

## Feature Modules

The application is organized primarily by feature. Route files usually delegate to feature-owned UI, server loaders, and actions.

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
|-- lib/                         # Feature-specific helpers, schemas, and tests
|-- server/                      # Feature data loaders and service integrations
`-- types.ts                     # Feature types
```

### Auth Feature

```text
src/features/auth/
|-- components/
|   |-- LoginForm.tsx
|   |-- LoginView.tsx
|   `-- MicrosoftLogo.tsx
|-- hooks/
|   `-- useTeamsLogin.ts
`-- server/
    |-- auth-options.ts
    |-- cron-sync-users.ts
    |-- proxy-config.ts
    `-- session.ts
```

This feature owns NextAuth configuration, Microsoft login UI, Teams login hooks, session helpers, proxy auth behavior, and cron sync target resolution.

### Feeds Feature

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

This feature integrates RSS/XML blog feeds into an adaptive card layout.

### Evaluation Feature

```text
src/features/evaluation/
|-- components/
|   |-- ChatHistorySidebar.tsx
|   |-- ChatMessageList.tsx
|   `-- SelfEvaluationChat.tsx
`-- EvaluationPage.tsx
```

This feature powers the AI self-evaluation chatbot with conversation analysis and chat history.

### OneNote Feature

```text
src/features/onenote/
|-- actions/
|   |-- onenote-action-errors.ts
|   |-- onenote-notebook.action.ts
|   |-- onenote-page.action.ts
|   `-- onenote.action.ts
|-- components/
|   |-- ClearSectionDialog.tsx
|   |-- CreateNotebookDialog.tsx
|   |-- CreatePageDialog.tsx
|   |-- CreateSectionDialog.tsx
|   |-- DeleteNotebookDialog.tsx
|   |-- DeletePageDialog.tsx
|   |-- EmptyNotebookState.tsx
|   |-- NotebookCard.tsx
|   |-- NotebookDetailsView.tsx
|   |-- NotebookDialogs.tsx
|   |-- NotebookWorkspaceView.tsx
|   |-- PageEditor.tsx
|   |-- PageEditorContent.tsx
|   |-- PageEditorTitle.tsx
|   |-- PageListItem.tsx
|   |-- PagesPanel.tsx
|   |-- RenameNotebookDialog.tsx
|   |-- SectionsPanel.tsx
|   `-- notebook-details.utils.ts
|-- hooks/
|   |-- useNotebookCache.ts
|   |-- useNotebookDetailsState.ts
|   `-- useNotebookWorkspaceActions.ts
|-- lib/
|   |-- notebook-routes.test.ts
|   |-- notebook-routes.ts
|   |-- onenote-detail-schema.ts
|   |-- onenote-html-builder.ts
|   |-- onenote-notebook-schema.test.ts
|   |-- onenote-notebook-schema.ts
|   `-- onenote-parser.ts
|-- server/
|   |-- onenote-details-page.ts
|   |-- onenote-errors.ts
|   |-- onenote-mappers.ts
|   |-- onenote-notebook-resolver.ts
|   |-- onenote-notebook-service.ts
|   |-- onenote-page-service-helpers.ts
|   |-- onenote-page-service.ts
|   |-- onenote-page.ts
|   |-- onenote-runtime-cache.ts
|   |-- onenote-section-service.ts
|   |-- onenote-service.ts
|   `-- onenote-transcript-service.ts
`-- types.ts
```

This feature powers notebook listing, notebook detail pages, section/page navigation, page editing, notebook/page/section operations, runtime caching, and weekly transcript synchronization to OneNote.

### OneDrive Feature

```text
src/features/onedrive/
|-- actions/
|   |-- onedrive-meeting-sync-helpers.ts
|   |-- onedrive-meeting-sync.action.ts
|   |-- onedrive-task-sync.action.ts
|   `-- onedrive.action.ts
|-- components/
|   |-- FileContentSheet.tsx
|   |-- FolderCard.tsx
|   |-- OneDriveFolderCardsGrid.tsx
|   |-- OneDriveFolderDialogs.tsx
|   |-- OneDriveFolderView.tsx
|   |-- OneDrivePageHeader.tsx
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

This feature handles folder views, file reading/updating, rename/delete actions, and sync operations for meetings and tasks.

### Meetings Feature

```text
src/features/meetings/
|-- actions/
|   |-- sync.action.ts
|   `-- transcript.action.ts
|-- components/
|   |-- CalendarLoadingView.tsx
|   |-- CalendarView.tsx
|   |-- DateFilterClient.tsx
|   |-- MeetingCardClient.tsx
|   |-- MeetingList.tsx
|   |-- MeetingListWithSearch.tsx
|   |-- MeetingSearchBar.tsx
|   |-- TranscriptDialog.tsx
|   |-- TranscriptDialogHelpers.tsx
|   `-- TranscriptSummaryTab.tsx
|-- lib/
|   |-- date-filters.ts
|   |-- meeting-series-grouping.test.ts
|   |-- meeting-series-grouping.ts
|   |-- meeting-time.ts
|   |-- meeting-transcript-eligibility.ts
|   |-- raw-transcript.ts
|   |-- transcript-fallback.ts
|   |-- transcript-filenames.ts
|   |-- transcript-insight-cleaners.ts
|   |-- transcript-insight-coercion.ts
|   |-- transcript-insight-normalization.test.ts
|   |-- transcript-insight-normalization.ts
|   |-- transcript-insight-schema.ts
|   |-- transcript-insight-signal.ts
|   |-- transcript-insight-string-utils.ts
|   |-- week-boundaries.test.ts
|   |-- week-boundaries.ts
|   |-- week-grouping.ts
|   |-- weekly-sync-range.test.ts
|   `-- weekly-sync-range.ts
|-- server/
|   |-- calendar-page.ts
|   |-- llm-call-utils.ts
|   |-- meetings-service.ts
|   |-- monthly-sync-service.ts
|   |-- transcript-aggregation-provider.ts
|   |-- transcript-ai-parser.ts
|   |-- transcript-ai-prompts.ts
|   |-- transcript-ai-provider.ts
|   |-- transcript-db.ts
|   |-- transcript-fetcher.ts
|   |-- transcript-insight-mappers.ts
|   |-- transcript-insight-store.ts
|   |-- transcript-service.ts
|   |-- week-sync-pipeline.ts
|   |-- weekly-calendar-service.ts
|   |-- weekly-meeting-summaries.ts
|   |-- weekly-sync-log.ts
|   |-- weekly-sync-service.ts
|   |-- weekly-transcript-aggregation.ts
|   |-- weekly-transcript-fetcher.ts
|   `-- weekly-transcript-prompts.ts
`-- types.ts
```

This feature powers Microsoft Teams transcript integration, calendar loading, date filtering, transcript eligibility checks, meeting series grouping, LLM transcript analysis, insight extraction, and weekly/monthly transcript aggregation.

### Projects Feature

```text
src/features/projects/
|-- components/
|   |-- ProjectDetailComponents.tsx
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
|   |-- analysis/
|   |-- data/
|   |-- graph/
|   |-- project-details-page.ts
|   |-- projects-analyzer.ts
|   |-- projects-cache-resolver.ts
|   |-- projects-page.ts
|   `-- projects-service.ts
`-- types.ts
```

This feature powers project discovery, categorization, Microsoft Graph chat mapping, and project detail views.

### Tasks And Risk Items

```text
src/features/tasks/
|-- actions/
|   `-- tasks.action.ts
|-- components/
|   |-- TaskEditDialog.tsx
|   |-- TaskList.tsx
|   |-- TaskRow.tsx
|   `-- TasksView.tsx
|-- lib/
|   |-- task-assignee.test.ts
|   |-- task-assignee.ts
|   `-- task-list-utils.tsx
|-- server/
|   |-- tasks-page.ts
|   `-- tasks-service.ts
`-- types.ts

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

Tasks and risk items are loaded together by the `/tasks` route.

### Dashboard Feature

```text
src/features/dashboard/
|-- components/
|-- lib/
|-- server/
`-- types.ts
```

The dashboard module still contains UI and server loaders for action item previews, risk summaries, upcoming meetings, analyzed meetings, and failed analyses, but it is not mounted as a standalone route in the current App Router tree.

## Server Infrastructure

```text
src/server/
`-- clients/
    |-- graph-client.ts
    |-- graph-errors.ts
    |-- graph-utils.ts
    |-- openai-client.ts
    `-- supabase-admin.ts
```

- `graph-client.ts` centralizes Microsoft Graph access.
- `graph-errors.ts` and `graph-utils.ts` isolate Graph error and helper behavior.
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
|-- store/
|   `-- breadcrumb-store.ts
`-- utils/
    |-- assignee-utils.ts
    |-- cn.ts
    |-- format-relative-time.ts
    |-- person.ts
    |-- run-with-concurrency.test.ts
    |-- run-with-concurrency.ts
    |-- status-utils.tsx
    |-- transcript-markdown.ts
    `-- transcript.ts
```

These folders hold repo-wide concerns such as environment validation, app constants, page metadata, error reporting, breadcrumb state, assignee/status formatting, concurrency helpers, and transcript formatting/parsing utilities.

## Global Types

```text
src/types/
|-- chat.ts
`-- next-auth.d.ts
```

## Supabase Structure

```text
supabase/
|-- migrations/
|-- snippets/
|-- .gitignore
`-- config.toml
```

The migration history currently covers transcript insight normalization, task/risk workflows, OneDrive sync runs, NextAuth adapter tables, chat sessions, tech blog feeds, and notifications.

## Scripts

- `npm run dev` -> `next dev --webpack`
- `npm run dev:turbo` -> `next dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run test`
- `npm run test:watch`
- `npm run cron:weekly` -> starts `scripts/weekly-cron.mjs`

## Notes On The Current Architecture

- The repo is feature-first rather than layer-first.
- App Router pages are thin entrypoints that delegate to feature components, actions, and server loaders.
- The active navigation is defined in `src/components/layout/sidebar-config.ts`.
- OneNote and OneDrive keep Graph-facing code inside feature services and actions rather than route files.
- Weekly meeting sync is orchestrated through `src/features/meetings/server/weekly-sync-service.ts` and exposed through `src/app/api/cron/weekly/route.ts`.
- Shared infrastructure is intentionally small: most domain behavior lives under `src/features`.

*Updated: 2026-07-07*
