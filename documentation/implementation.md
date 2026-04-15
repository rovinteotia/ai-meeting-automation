Excellent! Since you are already logged into the Ubuntu VM via SSH (`ubuntu@172.16.10.34`), we can start preparing the foundational API environment right away. 

Below are the step-by-step instructions. You can copy and paste these commands directly into your terminal. We will use **Python (FastAPI)**, as it's the fastest and most modern framework for building this kind of backend API.

### Step 1: Update System & Install Python Requirements
First, let's make sure the system's package list is up-to-date and install the necessary Python tools.
```bash
sudo apt update
sudo apt install -y python3-pip python3-venv
```

### Step 2: Create the Project Structure
Create a dedicated folder for the API, navigate into it, and set up an isolated Python Virtual Environment so packages don't conflict with system files.
```bash
mkdir -p ~/ai-meeting-backend
cd ~/ai-meeting-backend
python3 -m venv venv
source venv/bin/activate
```
*(You should see `(venv)` appear at the beginning of your terminal prompt)*

### Step 3: Install the Core Libraries
Install FastAPI (the web framework), Uvicorn (the web server), the Azure OpenAI library, and `python-dotenv` (to manage API keys securely).
```bash
pip install fastapi uvicorn openai python-dotenv pydantic
```

### Step 4: Write the API Code
You need to create your main Python script and standard environment file. We will use the terminal text editor `nano` for this.

1. **Open the editor to create `main.py`**:
   ```bash
   nano main.py
   ```
2. **Paste the following code** inside the editor (this provides the `/process-meeting` endpoint for Power Automate to call):

   ```python
   import os
   from fastapi import FastAPI, HTTPException
   from pydantic import BaseModel
   from openai import AzureOpenAI
   from dotenv import load_dotenv

   # Load environment variables from .env file
   load_dotenv()

   app = FastAPI(title="AI Meeting Automation API")

   # Initialize Azure OpenAI Client
   try:
       client = AzureOpenAI(
           azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
           api_key=os.getenv("AZURE_OPENAI_API_KEY"),
           api_version=os.getenv("AZURE_OPENAI_API_VERSION")
       )
   except Exception as e:
       print("Ensure your .env variables are set correctly:", e)

   # Define the expected JSON payload format from Power Automate
   class MeetingRequest(BaseModel):
       transcript: str
       meeting_id: str

   @app.get("/")
   def read_root():
       return {"status": "API is running securely!"}

   @app.post("/process-meeting")
   def process_meeting(request: MeetingRequest):
       try:
           # Prompt strictly instructing AI what to extract
           system_prompt = """
           Analyze the following meeting transcript. You must extract:
           1. Core Summary (3 bullet points max)
           2. All Action Items (What is the task, Who is the assignee, What is the deadline)
           3. Key Decisions Made
           
           Return ONLY a raw JSON object with the keys: 
           {"summary": [], "action_items": [{"task":"", "assignee":"", "deadline":""}], "decisions": []}
           """

           response = client.chat.completions.create(
               model=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME"),
               messages=[
                   {"role": "system", "content": system_prompt},
                   {"role": "user", "content": request.transcript}
               ],
               temperature=0.3, # Keep low for consistent JSON extraction
               response_format={ "type": "json_object" }
           )

           # Return the JSON extracted by AI back to Power Automate
           return {"meeting_id": request.meeting_id, "results": response.choices[0].message.content}

       except Exception as e:
           raise HTTPException(status_code=500, detail=str(e))
   ```
3. To save and exit `nano`: Press `Ctrl + O` -> `Enter` (to save), then `Ctrl + X` (to exit).

### Step 5: Configure your Environment Variables
You need a place to safely store your Azure keys. 
1. **Create the `.env` file**:
   ```bash
   nano .env
   ```
2. **Paste this skeleton**, but **replace the placeholder values later** once you create the Azure OpenAI Resource in the Azure Portal:
   ```env
   AZURE_OPENAI_ENDPOINT="https://YOUR-RESOURCE-NAME.openai.azure.com/"
   AZURE_OPENAI_API_KEY="YOUR_KEY_HERE"
   AZURE_OPENAI_DEPLOYMENT_NAME="gpt-4o"
   AZURE_OPENAI_API_VERSION="2024-02-15-preview"
   ```
3. Save and exit (`Ctrl + O` -> `Enter` -> `Ctrl + X`).

### Step 6: Test the Server Locally
To ensure your server can start up, run it using Uvicorn on port 8000:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```
It will display `Application startup complete`. At this point, your VM is successfully set up to host the Python API. 

---
### What's Next? (Azure OpenAI Setup)
Since your backend now requires the Azure credentials to actually process the meeting data, your next task is to log into the [Azure Portal](https://portal.azure.com/) via your web browser to create the "Azure OpenAI Service", deploy a model (like `gpt-4o`), and copy the keys back into your `.env` file! Let me know when you are ready to configure that or if you hit any roadblocks running the commands above.