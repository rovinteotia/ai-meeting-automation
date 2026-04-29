# AI Meeting Automation 🎙️🤖

A modern Next.js platform that leverages Microsoft Graph API to surface your meeting transcripts directly through a high-performance dashboard.

## ✨ Key Features

- **Direct Ingestion**: Fetch meeting events and transcripts directly via Microsoft Graph API.
- **Real-Time Dashboard**: A clean calendar view of your Outlook meetings with on-demand transcript access.
- **Azure AD Integration**: Secure authentication and authorization using NextAuth.js and Azure AD.
- **Modern UI**: Responsive, premium dashboard built with Tailwind CSS and shadcn/ui.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Full-Stack Framework | [Next.js](https://nextjs.org/) (App Router, Server Components) |
| Styling | Tailwind CSS v4, [shadcn/ui](https://ui.shadcn.com/) |
| Auth | [NextAuth.js](https://next-auth.js.org/) with Azure AD provider |
| Graph Integration | Microsoft Graph API v1.0 |

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- An Azure AD App Registration (Client ID, Tenant ID, Client Secret)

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
├── frontend/                          # Next.js application
│   ├── app/
│   │   ├── api/
│   │   │   └── auth/[...nextauth]/    # NextAuth OAuth handler
│   │   ├── dashboard/
│   │   │   └── page.tsx               # Protected calendar page (Server Component)
│   │   ├── layout.tsx                 # Root layout (AuthProvider + Toaster)
│   │   └── page.tsx                   # Landing / sign-in page
│   │
│   ├── components/
│   │   ├── features/
│   │   │   └── meetings/              # Meeting-specific UI components
│   │   │       ├── MeetingCardClient.tsx
│   │   │       ├── DateFilterClient.tsx
│   │   │       └── index.ts           # Barrel export
│   │   ├── providers/
│   │   │   └── AuthProvider.tsx       # SessionProvider wrapper
│   │   └── ui/                        # shadcn/ui primitives (auto-generated)
│   │
│   ├── lib/
│   │   ├── auth.ts                    # NextAuth config & Azure AD token refresh
│   │   └── utils.ts                   # Shared utility helpers (cn, etc.)
│   │
│   ├── services/
│   │   └── meetings.ts                # Graph API data-fetching layer
│   │
│   └── types/
│       ├── meeting.ts                 # Shared types: OutlookEvent
│       └── next-auth.d.ts             # NextAuth Session type augmentation
│
├── .gitignore
└── README.md
```

## 🗺️ Roadmap

- [ ] Real-time AI meeting transcription via Graph API streaming
- [ ] AI-powered meeting summarization and action item extraction
- [ ] Multi-tenant dashboard for team-wide meeting analytics
- [ ] Slack / Microsoft Teams notification support
- [ ] Export meeting transcripts to PDF or Word

---

Developed by **Achman Saxena**
: "Q2 Planning Call",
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