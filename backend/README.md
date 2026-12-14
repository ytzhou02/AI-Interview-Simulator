# Backend API

## Run
```powershell
cd work/backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env and set your API key. Never commit .env.
uvicorn main:app --reload
```

Open `http://127.0.0.1:8000/docs` for API docs.

## Endpoints
- `GET /health`
- `POST /api/interviews` `{ "role": "java_backend" | "web_frontend" }`
- `POST /api/interviews/{session_id}/messages` `{ "message": "..." }`
- `POST /api/interviews/{session_id}/report`

Sessions are in memory for this MVP and are cleared when the server restarts.
