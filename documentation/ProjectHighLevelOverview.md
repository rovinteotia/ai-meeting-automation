# Workspace.AI — High Level Project Overview Documentation

## AI-Powered Meeting Intelligence & Action Tracking Platform

### Prepared By

Achman Saxena

### Department

Software Engineering

### Project Type

AI-Powered Productivity & Collaboration Platform

---

# 1. Executive Summary

Modern teams spend a large amount of time in meetings, but important decisions, action items, deadlines, and follow-ups often get lost in lengthy conversations and scattered notes.

Workspace.AI is an AI-powered meeting intelligence platform that transforms Microsoft Teams meeting conversations into structured, actionable, and searchable insights.

The platform automatically fetches meeting transcripts, analyzes them using Large Language Models (LLMs), and generates:

* meeting summaries
* action items
* project insights
* decisions
* risks
* follow-up tasks

All processed information is stored and displayed through a centralized dashboard, helping teams reduce manual work, improve accountability, and increase productivity.

Workspace.AI also integrates with OneDrive to store editable meeting documentation such as transcripts, summaries, and task files in Markdown format for future reference and collaboration.

---

# 2. Problem Statement

Organizations commonly face several challenges related to meeting management and execution.

## 2.1 Manual Note Taking

Employees spend significant time writing meeting notes and summaries manually.

## 2.2 Lost Action Items

Important tasks discussed during meetings are often forgotten or not tracked properly.

## 2.3 Lack of Structured Insights

Meeting discussions are usually unstructured, making it difficult to quickly identify:

* decisions
* deadlines
* responsibilities
* risks

## 2.4 Difficulty Tracking Projects

Project-related discussions remain scattered across multiple meetings and chats.

## 2.5 Documentation Management Issues

Teams struggle to maintain clean, editable, and reusable meeting documentation.

These issues reduce operational efficiency and slow down project execution.

---

# 3. Proposed Solution

Workspace.AI solves these problems by converting Microsoft Teams meetings into structured business intelligence.

The platform performs the following workflow:

1. Fetches meeting transcripts from Microsoft Teams using Microsoft Graph API
2. Processes transcripts using AI models (LLMs)
3. Extracts:

   * action items
   * owners
   * deadlines
   * decisions
   * risks
4. Generates structured meeting summaries
5. Stores generated outputs in Supabase
6. Saves editable Markdown files to OneDrive
7. Displays all insights inside a centralized dashboard

This allows teams to instantly understand meeting outcomes without manually reviewing lengthy conversations.

---

# 4. System Architecture Overview

## High-Level Process Flow

```text
Microsoft Teams Meeting
        ↓
Microsoft Graph API
(Transcript Fetch)
        ↓
Next.js Application Layer
(API + UI + Routing)
        ↓
LLM AI Processing
(Cerebras API + Llama Model)
        ↓
Structured Outputs
 ├── Action Items
 ├── Meeting Summaries
 ├── Decisions & Risks
 └── OneDrive Markdown Files
        ↓
Supabase Database
        ↓
Workspace.AI Dashboard
```

---

# 5. Core Features

## 5.1 Secure Microsoft Authentication

Users securely sign in using their Microsoft account.

The application connects directly with Microsoft services to access:

* Teams meetings
* transcripts
* calendar information
* OneDrive files

---

## 5.2 AI Meeting Intelligence

Workspace.AI analyzes meeting transcripts using LLM-based AI processing.

The system automatically extracts:

* action items
* task owners
* deadlines
* key decisions
* risks and blockers
* follow-up activities

This removes the need for manual meeting analysis.

---

## 5.3 AI-Generated Meeting Summaries

After transcript processing, the application generates concise and structured meeting summaries.

Summaries include:

* discussion highlights
* decisions made
* next steps
* responsibilities
* important context

Users can quickly understand entire meetings within seconds.

---

## 5.4 Action Item Tracking

Detected tasks are converted into structured action items.

Each task may include:

* owner name
* deadline
* status
* meeting reference

This improves accountability and execution tracking across teams. Users can view and update the status of meeting follow-up tasks directly within the platform.

---

## 5.5 Project Intelligence

Workspace.AI groups related discussions into project-level insights.

Users can:

* view active projects
* explore project summaries
* review latest project context
* understand ongoing discussions

The system powers project discovery and categorization via AI classification heuristics, alongside Microsoft Graph integration for chat mapping. This creates a centralized project knowledge system.

---

## 5.6 OneDrive Documentation Integration

The platform automatically generates and stores:

* raw transcripts
* summarized transcripts
* task files

All files are saved in `.md` (Markdown) format.

Benefits of Markdown storage:

* easy to read
* editable
* reusable
* lightweight
* version-friendly

Users can directly manage files from the OneDrive integration screen, which includes folder views, file content preview and editing, rename/delete actions, and synchronized workflows for meetings and tasks.

---

## 5.7 Microsoft OneNote Integration

Workspace.AI provides dedicated workspace management for Microsoft OneNote.

Users can:

* browse available notebooks and view details
* navigate through sections and pages
* create and delete notebook pages
* edit OneNote pages directly in-app

This tightly integrates meeting insights directly into established enterprise knowledge bases.

---

## 5.8 Risk Items Tracking

The platform identifies potential project risks and blockers discussed during meetings.

Users can track and mitigate these issues with details including:

* risk description
* severity levels
* current status
* meeting context

This proactive tracking ensures potential blockers are managed before they impact project delivery.

---

## 5.9 Productivity Dashboard

The dashboard provides a centralized overview of:

* upcoming meetings
* analyzed meetings
* pending action items
* project insights
* risk highlights

This helps users stay organized and informed from a single workspace.

---

# 6. Technology Stack

| Layer          | Technology                              |
| -------------- | --------------------------------------- |
| Frontend       | Next.js 16.2.4 (App Router)             |
| UI Framework   | React 19.2.4 + Tailwind CSS 4           |
| Authentication | Microsoft Authentication (NextAuth)     |
| Meeting Data   | Microsoft Graph API                     |
| AI Processing  | Cerebras API + Llama Model / OpenAI SDK |
| Database       | Supabase                                |
| File Storage   | Microsoft OneDrive & Microsoft OneNote  |
| Backend APIs   | Next.js Server Actions / APIs           |

---

# 7. Application Workflow

## Step 1 — User Authentication

Users securely log in using their Microsoft account.

## Step 2 — Meeting Data Fetch

The system fetches:

* meetings
* transcripts
* participant details
* Teams links

using Microsoft Graph API.

## Step 3 — AI Processing

Meeting transcripts are processed using the Llama model through the Cerebras API.

The AI extracts:

* summaries
* tasks
* decisions
* risks

## Step 4 — Structured Data Generation

The system generates structured outputs for dashboard visualization and documentation.

## Step 5 — Storage & File Generation

Processed data is:

* stored in Supabase
* exported as Markdown files to OneDrive

## Step 6 — Dashboard Visualization

Users can explore all meeting insights from the Workspace.AI dashboard.

---

# 8. Example Use Case

### Meeting Conversation

> "Rahul will prepare the client proposal by Friday and Priya will review the budget risks."

### Workspace.AI Automatically:

* detects both action items
* identifies responsible owners
* recognizes the deadline
* extracts project risks
* generates meeting summary
* stores task details in dashboard
* creates editable Markdown documentation

This eliminates manual follow-up tracking.

---

# 9. Business Benefits

## Reduced Manual Effort

Eliminates manual note-taking and summary preparation.

## Improved Accountability

Every action item is linked with responsible owners and deadlines.

## Faster Decision Execution

Teams can quickly act on structured outcomes.

## Better Knowledge Management

Meeting insights become searchable and reusable.

## Improved Collaboration

Teams stay aligned on tasks, risks, and project updates.

---

# 10. Target Users

Workspace.AI can be used by:

* project management teams
* software development teams
* consulting teams
* IT operations teams
* startup teams
* product management teams
* business teams

---

# 11. Minimum Viable Product (MVP)

The current MVP includes:

* Microsoft login
* Teams transcript fetching
* AI meeting analysis
* action item tracking and status updates
* meeting summary generation
* project discovery and AI categorization
* risk items and severity tracking
* Microsoft OneNote workspace integration (browsing, creating, editing)
* OneDrive file management and Markdown sync
* dashboard visualization
* Supabase data storage

---

# 12. Future Enhancements

Potential future improvements include:

* AI productivity scoring
* meeting effectiveness analytics
* automated reminders
* team performance insights
* advanced project tracking
* Slack / Jira integrations
* multi-platform meeting support
* real-time meeting analysis (live transcription and insight extraction during an active meeting, as opposed to post-meeting processing)

---

# 13. Strategic Value

Workspace.AI demonstrates how AI can transform organizational productivity by:

* reducing operational overhead
* improving meeting efficiency
* structuring organizational knowledge
* accelerating project execution
* enhancing collaboration workflows

The platform combines AI, cloud integrations, and structured documentation into one unified productivity ecosystem.

---

# 14. Suggested Video Flow (Very Important)

## Part 1 — Problem Statement

Explain:

* meetings are lengthy
* action items get lost
* manual notes waste time
* teams struggle to track follow-ups

---

## Part 2 — Introduce Workspace.AI

Explain:

* what Workspace.AI is
* how it solves meeting productivity issues
* benefits for teams and organizations

---

## Part 3 — Architecture / Process Flow

Show the architecture diagram and explain:

* Teams Meeting
* Graph API
* Next.js layer
* AI processing
* summaries & action items
* Supabase
* dashboard

---

## Part 4 — Live Walkthrough

Demonstrate:

1. Login with Microsoft
2. Centralized Dashboard (Interactive tabs for upcoming, analyzed, risks, and tasks)
3. Calendar View (Meeting schedules)
4. Projects section (Project context and discussions)
5. Dedicated Tasks page (Tracking action items, assignees, deadlines)
6. Dedicated Risk Items page (Managing risks and severity levels)
7. Microsoft OneNote Notebook Workspace (Browsing, creating, and editing notebooks, sections, and pages)
8. OneDrive Integration (Managing Markdown transcripts, summaries, and documentation)

---

## Part 5 — Business Benefits

Explain:

* time saving
* productivity improvement
* structured collaboration
* accountability
* reusable documentation

---

# 15. Final Conclusion

Workspace.AI transforms raw meeting conversations into structured intelligence and actionable workflows.

By combining Microsoft integrations, AI-powered transcript analysis, centralized dashboards, and editable documentation, the platform helps teams:

* reduce manual effort
* improve collaboration
* track execution effectively
* manage projects more intelligently

Workspace.AI acts as a centralized meeting intelligence system designed for modern AI-driven productivity workflows.