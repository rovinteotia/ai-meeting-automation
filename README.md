# AI Meeting Automation 🎙️🤖

An end-to-end automation platform that leverages Large Language Models (LLMs) to transform meeting transcripts into structured, actionable insights.

## ✨ Key Features

- **Automated Ingestion**: Seamlessly fetch meeting transcripts via Microsoft Graph and Power Automate.
- **AI-Powered Analysis**: High-speed transcript processing using Cerebras, Gemini, or OpenAI API.
- **Structured Storage**: Automatically stores summaries, action items, and meeting metadata in a local SQLite database.
- **Actionable Insights**: Generates structured JSON outputs including attendee lists, key decisions, and follow-up tasks.

## 🛠️ Technology Stack

- **Full-Stack Framework**: [Next.js](https://nextjs.org/) (App Router, React, API Routes)
- **Styling**: Tailwind CSS, shadcn/ui
- **Database**: SQLite (via `better-sqlite3`)
- **LLM Engine**: [Cerebras](https://cerebras.ai/) / [Google Gemini](https://ai.google.dev/)
- **Integration**: Microsoft Graph API, Azure AD

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- An Azure AD App Registration (Client ID, Tenant ID, Secret)
- API Keys for Cerebras/Gemini

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://bitbucket.org/qtsolv/ai-meeting-automation.git
   cd ai-meeting-automation/frontend
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

### Configuration

Create a `.env.local` file in the `frontend/` directory:
```env
LLM_BASE_URL="https://api.cerebras.ai/v1" 
LLM_API_KEY="your_cerebras_key"
LLM_MODEL_NAME="llama3.1-8b"
AZURE_CLIENT_ID="your_client_id"
AZURE_TENANT_ID="your_tenant_id"
MICROSOFT_CLIENT_SECRET="your_client_secret"
```

### Running the Application

Start the Next.js development server (ensure you are inside the `frontend` folder):
```bash
npm run dev
```
The web application and API endpoints will be available at `http://localhost:3000`.

## 📂 Project Structure

- `frontend/`: The core Next.js application.
  - `app/api/`: Backend API routes handling LLM processing and Microsoft Graph integration.
  - `app/`: Frontend React components and pages.
  - `lib/`: Shared utilities including the `better-sqlite3` database connection configuration.
- `Backend/`: (Legacy) Original FastAPI backend, retained for reference.
- `References/`: Development notes and sample JSON outputs.
- `documentation/`: Implementation guides and roadmap.

## 🗺️ Roadmap

- [ ] Real-time meeting transcription integration.
- [ ] Multi-tenant dashboard for meeting analytics.
- [ ] Slack/Microsoft Teams notification support.

---
Developed by **Achman Saxena**