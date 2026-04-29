# AI Meeting Automation 🎙️🤖

An end-to-end automation platform that leverages Large Language Models (LLMs) to transform meeting transcripts into structured, actionable insights — surfaced through a modern Next.js dashboard.

## ✨ Key Features

- **Automated Ingestion**: Fetch meeting transcripts via Microsoft Graph API and Power Automate.
- **AI-Powered Analysis**: High-speed transcript processing using Cerebras, Gemini, or any OpenAI-compatible LLM.
- **Structured Storage**: Automatically stores summaries, action items, and decisions in a local SQLite database.
- **Dashboard**: A real-time calendar view of Outlook meetings with per-meeting transcript summaries, action items, and decisions displayed in a modal dialog.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Full-Stack Framework | [Next.js](https://nextjs.org/) (App Router, Server Components, API Routes) |
| Styling | Tailwind CSS v4, [shadcn/ui](https://ui.shadcn.com/) |
| Database | SQLite via [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3) |
| Auth | [NextAuth.js](https://next-auth.js.org/) with Azure AD provider |
| LLM | [Cerebras](https://cerebras.ai/) / [Google Gemini](https://ai.google.dev/) (OpenAI-compatible) |
| Graph Integration | Microsoft Graph API v1.0 |

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- An Azure AD App Registration (Client ID, Tenant ID, Client Secret)
- An LLM API key (Cerebras, Gemini, or OpenAI)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://bitbucket.org/qtsolv/ai-meeting-automation.git
   cd ai-meeting-automation/frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

### Configuration

Create a `.env.local` file inside the `frontend/` directory:

```env
# LLM Configuration (OpenAI-compatible endpoint)
LLM_BASE_URL="https://api.cerebras.ai/v1"
LLM_API_KEY="your_cerebras_or_openai_key"
LLM_MODEL_NAME="llama3.1-8b"

# Azure AD (Microsoft Graph / NextAuth)
AZURE_CLIENT_ID="your_azure_client_id"
AZURE_TENANT_ID="your_azure_tenant_id"
MICROSOFT_CLIENT_SECRET="your_azure_client_secret"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="a_random_32+_character_secret_string"
```

> **Tip**: Generate `NEXTAUTH_SECRET` with `openssl rand -base64 32`.

### Running the Application

```bash
cd frontend
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

## 📂 Project Structure

```
AI Meeting Automation/
├── documentation/
│   ├── implementation.md
│   └── roadmap.md
│
├── frontend/                          # Next.js full-stack application
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/    # NextAuth OAuth handler
│   │   │   └── process-meeting/
│   │   │       └── route.ts           # POST: LLM analysis + SQLite write
│   │   ├── dashboard/
│   │   │   └── page.tsx               # Protected calendar page (Server Component)
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx                 # Root layout (AuthProvider + Toaster)
│   │   └── page.tsx                   # Landing / sign-in page
│   │
│   ├── components/
│   │   ├── features/
│   │   │   └── meetings/              # Meeting-specific UI components
│   │   │       ├── MeetingCardClient.tsx
│   │   │       ├── DateFilterClient.tsx
│   │   │       └── index.ts           # Barrel export
│   │   └── ui/                        # shadcn/ui primitives (auto-generated)
│   │
│   ├── context/
│   │   └── AuthProvider.tsx           # SessionProvider wrapper
│   │
│   ├── lib/
│   │   ├── auth.ts                    # NextAuth config & Azure AD token refresh
│   │   ├── db.ts                      # SQLite connection & schema initialization
│   │   └── utils.ts                   # Shared utility helpers (cn, etc.)
│   │
│   ├── services/
│   │   └── meetings.ts                # Graph API + SQLite data-fetching layer
│   │
│   └── types/
│       ├── meeting.ts                 # Shared types: OutlookEvent, LocalMeetingInfo
│       └── next-auth.d.ts             # NextAuth Session type augmentation
│
├── .gitignore
└── README.md
```

## 🔌 API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/process-meeting` | Accepts a meeting transcript, runs LLM analysis, and persists results to SQLite |
| `GET/POST` | `/api/auth/[...nextauth]` | Handles Azure AD OAuth flow (managed by NextAuth) |

### `POST /api/process-meeting` — Request Body

```json
{
  "subject": "Q2 Planning Call",
  "meeting_id": "<Graph API event ID>",
  "transcript": "Full transcript text..."
}
```

## 🗺️ Roadmap

- [ ] Real-time meeting transcription via Graph API streaming
- [ ] Multi-tenant dashboard for team-wide meeting analytics
- [ ] Slack / Microsoft Teams notification support
- [ ] Export meeting summaries to PDF or Word

---

Developed by **Achman Saxena**