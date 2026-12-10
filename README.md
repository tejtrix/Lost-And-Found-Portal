# The Lost & Found Detective

An AI-powered campus Lost & Found recovery platform that identifies matches between lost and found items using multimodal image analysis, deterministic weighted scoring, anti-fraud ownership verification, coordinated campus handoffs, and event-driven notifications.

---

## Problem Statement

Campus lost-and-found workflows typically rely on scattered notice boards, generic spreadsheets, or unverified social media posts. Students struggle to match vague text descriptions with found items, and staff have no reliable way to verify true ownership before handing over valuables.

**The Lost & Found Detective** solves this with a 5-agent pipeline that extracts structured visual clues from photos, computes transparent multi-signal match scores, protects private ownership details via challenge questions, and coordinates safe recovery.

---

## Key Features

* **Multimodal Lost & Found Reporting:** Report lost items (with optional photo and hidden private ownership details) or found items (with required photo evidence and finder verification notes).
* **Gemini Vision Analysis:** Automatically extracts item category, brand, colour, distinctive features, and a structured description from uploaded photographs.
* **Weighted AI Matching Engine:** Deterministically scores candidate pairs across visual clues (`25%`), descriptions (`25%`), brand/category (`20%`), colour (`10%`), location (`10%`), and timeline (`10%`), enriched with qualitative Gemini reasoning.
* **Anti-Fraud Ownership Verification:** Generates 3 challenge questions anchored on hidden reporter/finder details, limits guessing to 3 attempts, and routes ambiguous responses to `manual_review` instead of auto-approving.
* **Recovery Coordinator:** Enforces strict state transitions (`ownership_verified` -> `handover_scheduled` -> `recovered`), issues pickup codes, and updates item and dashboard statistics upon completion.
* **In-App Notification System:** Automatically alerts users across match detection, verification outcomes, handover scheduling, and recovery completion with read/unread management.

---

## The Five AI Agents

1. **Vision Agent (`backend/agents/vision_agent.py`)**
   * Uses the `google-genai` SDK to inspect uploaded item photos and return structured JSON (`item_name`, `category`, `brand`, `color`, `features`, `description`).
2. **Matching Agent (`backend/agents/matching_agent.py`)**
   * Compares lost and found items using deterministic weighted similarity scoring (handling missing images or descriptions gracefully) plus Gemini semantic comparison (`matching_features`, `differences`, `explanation`), preventing duplicate matches and keeping all matches `pending_verification`.
3. **Verification Agent (`backend/agents/verification_agent.py`)**
   * Generates 3 ownership challenge questions without leaking private clues or expected answers, validates answers deterministically with a secondary Gemini ambiguity check, enforces a 3-attempt limit, and assigns `approved`, `manual_review`, or `rejected`.
4. **Recovery Coordinator Agent (`backend/agents/recovery_agent.py`)**
   * Blocks recovery unless ownership verification is `approved`, prevents duplicate recovery records, schedules handover location/time, and marks items as `recovered`.
5. **Notification Agent (`backend/agents/notification_agent.py`)**
   * Persists template-based notifications in SQLite for `potential_match_detected`, `verification_approved`, `verification_rejected`, `verification_manual_review`, `handover_scheduled`, and `item_recovered`, with duplicate-event prevention and fail-safe execution.

---

## Technology Stack

* **Frontend:** React, React Router, Tailwind CSS, Lucide React, Vite
* **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic, python-dotenv
* **AI:** Google Gemini API (`google-genai` SDK)
* **Database & Storage:** SQLite (`lost_found.db`) and local image storage (`backend/uploads/`)

---

## System Architecture

```text
React + Tailwind SPA (frontend)
        │  REST JSON / multipart-form-data
        ▼
FastAPI Backend (backend/main.py)
  ├── Vision Agent        ──► Google Gemini API (image -> structured JSON)
  ├── Matching Agent      ──► Deterministic scorer + Gemini comparison
  ├── Verification Agent  ──► Challenge Q&A + deterministic/ambiguity gates
  ├── Recovery Agent      ──► State machine (verified -> scheduled -> recovered)
  └── Notification Agent  ──► Event-driven SQLite alerts
        │
        ▼
SQLite Database (lost_found.db) + Local Uploads (/uploads/*)
```

---

## Project Folder Structure

```text
lost_and_found/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── main.py
│   └── agents/
│       ├── __init__.py
│       ├── vision_agent.py
│       ├── matching_agent.py
│       ├── verification_agent.py
│       ├── recovery_agent.py
│       └── notification_agent.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── context/LostFoundContext.jsx
        ├── components/
        ├── data/
        ├── pages/
        └── utils/
```

---

## Installation & Setup

### 1. Environment Variables

Copy `backend/.env.example` to `backend/.env` and set your Gemini API key and allowed frontend origin(s):

```env
GOOGLE_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
CORS_ORIGINS=https://your-frontend-domain.com,http://localhost:5173
FRONTEND_URL=https://your-frontend-domain.com
```

Copy `frontend/.env.example` to `frontend/.env` and set your backend URL:

```env
VITE_API_BASE_URL=https://your-backend-api-domain.com
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Frontend Setup

```bash
cd frontend
npm install
```

---

## Running the Application

Start both servers in separate terminals:

**Backend (FastAPI on `http://127.0.0.1:8000`):**
```bash
cd backend
uvicorn main:app --reload --port 8000
```

**Frontend (Vite on `http://localhost:5173`):**
```bash
cd frontend
npm run dev
```

---

## API Documentation

Interactive Swagger documentation is available automatically when the backend is running:
* Swagger UI: `http://127.0.0.1:8000/docs`
* OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

Key endpoints:
* **Items & Stats:** `POST /api/lost-items`, `GET /api/lost-items`, `POST /api/found-items`, `GET /api/found-items`, `GET /api/dashboard/stats`
* **Matching:** `POST /api/matches/run`, `GET /api/matches`, `GET /api/matches/{match_id}`, `POST /api/matches/{match_id}/refresh`
* **Verification:** `POST /api/verification/{match_id}/generate`, `GET /api/verification/{match_id}`, `POST /api/verification/{match_id}/submit`, `GET /api/verification/{match_id}/status`
* **Recovery:** `POST /api/recovery/{match_id}/initiate`, `PUT /api/recovery/{recovery_id}/schedule`, `PUT /api/recovery/{recovery_id}/complete`, `GET /api/recovery`, `GET /api/recovery/{recovery_id}`
* **Notifications:** `GET /api/notifications`, `GET /api/notifications/unread`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`, `DELETE /api/notifications/{id}`

---

## Future Enhancements

* Staff/admin override UI for resolving `manual_review` verification claims.
* Campus SSO authentication and real email/push delivery channels.
* Automated vector/embedding pre-filtering for large multi-thousand-item inventories.
