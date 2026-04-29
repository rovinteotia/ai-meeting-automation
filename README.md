# AI Meeting Automation 🎙️🤖

An end-to-end automation platform that leverages Large Language Models (LLMs) to transform meeting transcripts into structured, actionable insights.

## ✨ Key Features

- **Automated Ingestion**: Seamlessly fetch meeting transcripts via Microsoft Graph and Power Automate.
- **AI-Powered Analysis**: High-speed transcript processing using Cerebras, Gemini, or OpenAI API.
- **Structured Storage**: Automatically stores summaries, action items, and meeting metadata in a PostgreSQL/SQLite database.
- **Actionable Insights**: Generates structured JSON outputs including attendee lists, key decisions, and follow-up tasks.

## 🛠️ Technology Stack

- **Frontend**: [Next.js](https://nextjs.org/) (App Router, React), Tailwind CSS, shadcn/ui
- **Backend**: [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **LLM Engine**: [Cerebras](https://cerebras.ai/) / [Google Gemini](https://ai.google.dev/)
- **Database**: PostgreSQL (Production) / SQLite (Development)
- **Integration**: Microsoft Graph API, MSAL Authentication, Power Automate

## 🚀 Getting Started

### Prerequisites

- Python 3.10 or higher
- A `.env` file with necessary API credentials ([Sample Configuration](#configuration))

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://bitbucket.org/qtsolv/ai-meeting-automation.git
   cd ai-meeting-automation
   ```

2. **Set up Virtual Environment**:
   ```bash
   cd Backend
   python -m venv venv
   # Windows:
   .\venv\Scripts\activate
   # Mac/Linux:
   source venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

### Configuration

Create a `.env` file in the `Backend/` directory:
```env
CEREBRAS_API_KEY=your_key_here
GEMINI_API_KEY=your_key_here
DATABASE_URL=postgresql://user:password@localhost/dbname
```

### Running the Application

**Backend Server:**
Start the FastAPI server:
```bash
uvicorn main1:app --reload
```
The API documentation will be available at `http://localhost:8000/docs`.

**Frontend Server:**
Start the Next.js development server:
```bash
cd frontend
npm run dev
```
The web application will be available at `http://localhost:3000`.

## 📂 Project Structure

- `frontend/`: Next.js web application with Tailwind CSS and shadcn/ui.
- `Backend/`: API routes, models, and core logic.
- `References/`: Development notes and sample JSON outputs.
- `documentation/`: Implementation guides and roadmap.

## 🗺️ Roadmap

- [ ] Real-time meeting transcription integration.
- [ ] Multi-tenant dashboard for meeting analytics.
- [ ] Slack/Microsoft Teams notification support.

---
Developed by **Achman Saxena**