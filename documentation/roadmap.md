# AI Meeting → Action Automation Platform: Roadmap & Implementation Guide

This document outlines the structured approach, technical architecture update, and a step-by-step implementation guide for building the AI Meeting to Action Automation Platform. 

## 1. Updated System Architecture
Based on your infrastructure requirements, the Backend Services layer will be hosted on an Ubuntu VM rather than Azure Functions.

### Technology Stack
*   **Meeting Platform:** Microsoft Teams
*   **AI Processing:** Azure OpenAI Service
*   **Workflow Automation:** Microsoft Power Automate
*   **Application Interface:** Microsoft Power Apps
*   **AI Agent:** Microsoft Copilot Studio
*   **Backend Services:** **Ubuntu VM (172.16.10.34)** running Python/Node.js APIs
*   **Database:** Azure SQL / Dataverse

### Data Flow
1. **MS Teams:** Meeting takes place and transcript is generated.
2. **Power Automate (Trigger):** Detects new transcript and sends it to the VM backend API.
3. **Ubuntu VM Backend:** Receives transcript, orchestrates the prompt, and calls Azure OpenAI.
4. **Azure OpenAI:** Analyzes text, extracts action items, owners, deadlines, and summaries.
5. **Ubuntu VM Backend:** Parses AI response and structures the data.
6. **Azure SQL/Dataverse:** VM saves the structured meeting data and extracted tasks.
7. **Power Automate (Action):** Triggered by database inserts to create tasks in Planner/Jira, send Teams notifications to owners.
8. **Power Apps:** Connects to the database to display the Productivity Dashboard.

---

## 2. Structured Approach & Development Roadmap

The project will be executed in 4 distinct phases over a 12-week timeline.

### Phase 1: Foundation & Prototype (Weeks 1-3)
*   **Goal:** Establish connectivity between Teams, the VM backend, and Azure OpenAI to process a sample transcript.
*   **Deliverables:** VM setup, Azure OpenAI resource creation, basic Python/Node.js API endpoint, and a proof-of-concept transcript analysis.

### Phase 2: MVP Backend & AI Logic (Weeks 4-6)
*   **Goal:** Refine AI prompts for accurate extraction and finalize the database schema.
*   **Deliverables:** Azure SQL database setup, robust API error handling, optimized AI prompts, and automated parsing of AI outputs into JSON.

### Phase 3: Workflow Automation (Weeks 7-9)
*   **Goal:** Automate the end-to-end flow using Power Automate.
*   **Deliverables:** Flow to trigger on new transcripts, Flow to create tasks (e.g., MS Planner) based on DB entries, and automated summary emails.

### Phase 4: UI/UX & Pilot Deployment (Weeks 10-12)
*   **Goal:** Build the Power Apps dashboard and deploy for pilot testing.
*   **Deliverables:** Power Apps dashboard (Meetings analyzed, Tasks generated), Copilot Studio bot for querying meeting statuses, and user training sessions.

---

## 3. Step-by-Step Implementation Guide

### Step 1: VM Server Setup & Configuration
Since you are using a dedicated Ubuntu VM (`172.16.10.34`), we will set this up first as the core orchestration engine.

1.  **SSH into the Server:** Connect using your credentials (`ubuntu` / `1234`).
2.  **Install Dependencies:** Install Python 3.10+ (or Node.js), `pip`, Git, and a web server like Nginx or Gunicorn/Uvicorn.
3.  **Environment Variables:** Securely store your Azure OpenAI API keys, Database connection strings, and Tenant IDs in a `.env` file on the VM.
4.  **Create an API Service:** Build a REST API (using FastAPI/Flask for Python or Express for Node.js) with an endpoint like `POST /api/process-meeting` that Power Automate will call.

### Step 2: Configure Azure OpenAI
1.  Navigate to the Azure Portal and provision an **Azure OpenAI Service** resource.
2.  Deploy a model suited for complex text analysis (e.g., `gpt-4o` or `gpt-3.5-turbo-16k`).
3.  Copy the API Key and Endpoint URL into the VM's `.env` file.
4.  Design the system prompt. *Example: "Analyze the following transcript. Extract all action items, assignees, deadlines, and a 3-bullet summary. Output strictly in JSON format."*

### Step 3: Database Implementation
1.  Setup either **Dataverse** or **Azure SQL Database**.
2.  Create tables:
    *   `Meetings` (MeetingID, Topic, Date, SummaryText)
    *   `ActionItems` (ActionID, MeetingID, TaskDescription, Assignee, Deadline, Status)

### Step 4: Develop the Backend API Logic (On the VM)
Write the script on the VM that:
1.  Accepts the transcript payload from Power Automate.
2.  Sends the transcript + prompt to the Azure OpenAI endpoint.
3.  Receives the JSON response.
4.  Executes SQL `INSERT` commands to save the summary to the `Meetings` table and iterate over the action items to save them to the `ActionItems` table.

### Step 5: Build Power Automate Flows
**Flow 1: Ingestion**
1.  **Trigger:** "When a new transcript is generated" or "When a Teams meeting ends".
2.  **Action:** Extract transcript text.
3.  **Action:** HTTP HTTP POST request to your VM IP (`http://172.16.10.34/api/process-meeting`), passing the transcript text in the body.

**Flow 2: Task Creation & Notification**
1.  **Trigger:** "When a new row is added" to the `ActionItems` table.
2.  **Action:** Create a task in MS Planner or To-Do assigning it to the extracted `Assignee`.
3.  **Action:** Send an adaptive card via MS Teams to the assignee notifying them of their new task and deadline.

### Step 6: Power Apps Dashboard Development
1.  Create a Canvas App in Power Apps.
2.  Connect it to your Azure SQL / Dataverse tables.
3.  Build a gallery to view past meetings and their summaries.
4.  Build a dashboard screen with charts showing: Total Meetings Processed, Tasks Generated, Completion Rates.

### Step 7: Security & Best Practices (Crucial for VM)
*   **Change Default Passwords:** Immediately change the password for the `ubuntu` user from `1234` to a strong, secure password or switch exclusively to SSH Key authentication.
*   **Configure Firewall (UFW):** Allow incoming traffic only on necessary ports (e.g., 22 for SSH, 80/443 for API traffic). Restrict HTTP/HTTPS traffic so that only Power Automate IP ranges can hit your API endpoints if possible.
*   **HTTPS/SSL:** Setup a reverse proxy with Nginx and secure the API endpoint with a TLS/SSL certificate (using Let's Encrypt or your organization's CA).

---

> [!CAUTION]
> Please change the default VM password (`1234`) as soon as possible via SSH (`passwd ubuntu`), as exposing default credentials poses a significant security risk.
