# Application Restructuring Prompt

**CRITICAL: Application Architecture Change - From Multi-Tenant SaaS to Dual-Clinic System**

I need to fundamentally restructure this voice agent and admin portal application. Here are the comprehensive changes required:

## Current State
- Voice agent and chat system with backend admin portal
- Built for scalability with large user base
- Includes appointment scheduling functionality
- Generic multi-tenant architecture
- Landing page with demo functionality

## New Requirements

### 1. CLIENT STRUCTURE (Two Separate Clinics)
- **Clinic 1:** Reddington Dental
- **Clinic 2:** Belle Mead Dental
- Each clinic has its own separate voice agent with different scripts
- Each clinic has its own separate chatbot with different scripts
- Each clinic needs completely isolated data - no data sharing between clinics

### 2. AUTHENTICATION & ACCESS CONTROL
**Two distinct user roles with THREE separate logins total:**

**A. Clinic Admin Access (2 separate logins):**
- **Login 1:** Reddington Dental credentials (username/password for Reddington clinic)
- **Login 2:** Belle Mead Dental credentials (username/password for Belle Mead clinic)
- Each clinic can ONLY see their own data, insights, and voice agent performance
- Each clinic can view and test their own voice agent and chatbot directly within their portal (no public demo needed)
- Each clinic admin portal should have a dashboard showing:
  - Call logs and patient information collected by their voice agent
  - Chat logs and interactions
  - Voice agent performance metrics
  - List of collected patient data (name, email, phone, insurance, reason for visit)
  - Testing interface for their voice agent and chatbot

**B. Developer/Platform Admin Access (single login):**
- **Login 3:** Developer credentials (separate from both clinics)
- Full access to monitor both clinics
- Dashboard with dropdown menu to switch between Reddington Dental and Belle Mead Dental views
- Access to security monitoring and patient data oversight
- Ability to manage and modify voice agent flows for both clinics
- Platform health monitoring and debugging capabilities
- No scheduling functionality - only monitoring and management

### 3. LANDING PAGE CHANGES
**REMOVE:**
- ❌ All demo functionality from landing page
- ❌ Public-facing voice agent/chatbot testing
- ❌ Any trial or signup features

**NEW LANDING PAGE:**
- Simple, clean login page
- Three separate login portals clearly labeled:
  1. "Reddington Dental Login"
  2. "Belle Mead Dental Login"
  3. "Developer Admin Login"
- No demo or testing capabilities on landing page
- All agent/chatbot testing happens inside the authenticated clinic portals

### 4. VOICE AGENT FUNCTIONALITY CHANGES

**REMOVE:**
- All appointment scheduling features
- Multi-tenant scaling infrastructure
- Any functionality related to booking or calendar management

**KEEP & MODIFY:**
- Voice agent for answering missed calls
- Data collection capabilities
- Admin portal insights (modified per below)

**NEW VOICE AGENT BEHAVIOR:**
- Integrates with Twilio phone numbers (one per clinic)
- Activates after 5 rings when desk clerk doesn't answer
- Collects the following patient information:
  1. Patient name
  2. Email address
  3. Phone number (caller ID)
  4. Insurance provider
  5. Reason for visit
- Stores collected data in the admin portal database
- Sends email notification to the clinic immediately after call with all collected information
- Email should include: timestamp, patient details, and call recording/transcript if available

### 5. ADMIN PORTAL CHANGES

**Clinic Admin View (separate for each clinic):**
- Dashboard showing missed calls handled by voice agent
- Table/list view of collected patient information with sortable columns
- Email notification history
- **In-portal testing interface:** Clinic can interact with and test their voice agent and chatbot here
- Voice agent script viewer (read-only for clinic, editable for developer)
- Call recordings and transcripts
- Remove all scheduling/appointment features

**Developer Admin View:**
- Dropdown switcher to view either Reddington Dental or Belle Mead Dental data
- Security monitoring dashboard
- Database access logs
- Voice agent flow editor for both clinics
- Patient data encryption status
- System health metrics
- Ability to modify agent scripts and behaviors for each clinic independently
- Testing interface for both clinics' agents

### 6. TWILIO INTEGRATION
- Each clinic gets their own Twilio phone number configuration
- Voice agent connects to clinic's business number
- 5-ring delay before voice agent activation
- Call forwarding logic: Desk clerk → (5 rings) → Voice Agent

### 7. EMAIL NOTIFICATION SYSTEM
- Automated email sent to clinic after each voice agent interaction
- Email template should include:
  - Subject: "Missed Call - New Patient Information Collected"
  - Patient name
  - Phone number
  - Email address
  - Insurance provider
  - Reason for visit
  - Date/time of call
  - Link to admin portal for full details

### 8. DATA ARCHITECTURE
- Separate database schemas or clear data isolation for Reddington Dental and Belle Mead Dental
- Ensure no cross-clinic data leakage
- Maintain HIPAA-compliant data storage
- Developer access logs for all data access

## What to Keep from Current System
- Admin portal framework (modify as described above)
- Voice agent core technology
- Chat system (duplicate for both clinics with different scripts)
- Data collection and storage infrastructure

## What to Remove/Change
- ❌ Remove: Scalability features for multiple clients
- ❌ Remove: Appointment scheduling entirely
- ❌ Remove: Multi-tenant onboarding flows
- ❌ Remove: Landing page demo functionality
- ❌ Remove: Public testing interfaces
- ✏️ Change: Landing page → Simple three-portal login page
- ✏️ Change: Single admin view → Two isolated clinic views + one developer oversight view
- ✏️ Change: Generic voice agent → Two customized agents with different scripts
- ✏️ Change: Demo testing → In-portal testing for authenticated users only

## Summary of Login Structure
1. **Reddington Dental Portal:** Separate login, sees only Reddington data, can test Reddington agent/chatbot
2. **Belle Mead Dental Portal:** Separate login, sees only Belle Mead data, can test Belle Mead agent/chatbot
3. **Developer Portal:** Separate login, sees both clinics via dropdown, full system access

## Implementation Instructions
Please analyze the current codebase and provide a step-by-step implementation plan for these changes, identifying which files need modification, which need to be created, and which can be deleted.

---

## IMPLEMENTATION PROGRESS (as of 2026-02-06)

### What Has Been Built

#### Twilio Voice Agent Pipeline — WORKING
The full Twilio → WebSocket → Gemini Live API → Voice pipeline is built and tested. A successful 139-second test call was completed where Maya greeted the caller, collected name (Kiran Reddy), email, and insurance (Sigma).

**Architecture:**
- Twilio incoming call → POST `/api/twilio/voice/{clinic_id}` → returns TwiML with 25s pause (5-ring delay) + Media Stream connect
- Twilio Media Stream → WebSocket `/api/twilio/voice-stream/{clinic_id}` → bidirectional audio
- Audio: μ-law 8kHz (Twilio) ↔ PCM 16kHz/24kHz (Gemini) via `audioop`
- Post-call: `gemini-2.5-flash` text model extracts structured patient JSON from transcript → saves to Supabase → sends email to clinic

**Key files (backend):**
| File | Status | Purpose |
|------|--------|---------|
| `backend/services/gemini_live_bridge.py` | ✅ Complete | Bridges Twilio Media Streams ↔ Gemini Live API. Audio conversion, session management, post-call transcript extraction |
| `backend/routes/twilio_routes.py` | ✅ Complete | Webhook handlers: `/voice/{clinic_id}`, `/voice-direct/{clinic_id}`, `/voice-stream/{clinic_id}` (WebSocket), `/status-callback`, `/sms-webhook`, `/health` |
| `backend/services/supabase_service.py` | ✅ Complete | Server-side DB writes: patient inquiries, call logs, email logs |
| `backend/services/email_service.py` | ✅ Complete | SendGrid email notifications with HTML template |
| `backend/services/twilio_service.py` | ✅ Complete | TwiML generation (with delay + immediate connect variants) |
| `backend/services/voice_config_service.py` | ✅ Complete | Voice agent system instructions per clinic (Firestore + hardcoded fallback) |
| `backend/config/clinic_config.py` | ✅ Complete | Clinic configs (reddington, belle_mead) with Twilio numbers, notification emails |
| `backend/main.py` | ✅ Complete | FastAPI app with CORS, routes, startup logging |

### Critical Technical Details (READ BEFORE MAKING CHANGES)

**Gemini Live API (google-genai SDK v1.60.0):**
- `client.aio.live.connect()` is an async context manager, NOT awaitable
- Must use: `cm = connect(...)` then `session = await cm.__aenter__()` / `await cm.__aexit__(None,None,None)`
- Session methods: `send(input=..., end_of_turn=...)`, `receive()` (async iterator), `close()`
- `receive()` exits after each `turn_complete` — must wrap in `while self._running:` loop
- Only models supporting bidiGenerateContent: `gemini-2.5-flash-native-audio-{latest,preview-09-2025,preview-12-2025}`
- Currently using: `gemini-2.5-flash-native-audio-preview-12-2025`
- **Native audio models do NOT support function calling (tools).** Attempting tool calls crashes the session with "Operation is not implemented, or supported, or enabled"
- Patient data extraction is done POST-CALL using `gemini-2.5-flash` text model on the transcript

**Audio Pipeline:**
- Twilio sends base64-encoded μ-law 8kHz mono audio
- Convert: μ-law → PCM 16-bit 16kHz (for Gemini input)
- Gemini outputs PCM 24kHz
- Convert: PCM 24kHz → μ-law 8kHz (for Twilio output)
- Uses Python `audioop` module (deprecated in 3.11, removed in 3.13 — will need `audioop-lts` on upgrade)

**Post-Call Flow (in `twilio_routes.py` finally block):**
1. Close Gemini session
2. Extract patient data from transcript using `gemini-2.5-flash` text model
3. Save patient inquiry to Supabase `patient_inquiries` table
4. Send email notification to clinic via SendGrid
5. Log email in `email_logs` table
6. Save call log to `call_logs` table

### Environment Setup Required to Run

**Backend (.env at `backend/.env`):**
```
GEMINI_API_KEY=<set>
TWILIO_ACCOUNT_SID=<set>
TWILIO_AUTH_TOKEN=<set>
TWILIO_BELLE_MEAD_NUMBER=+18564327943
TWILIO_REDDINGTON_NUMBER=<not set — need to purchase>
SENDGRID_API_KEY=<set>
SENDGRID_FROM_EMAIL=<set>
SUPABASE_URL=<set>
SUPABASE_ANON_KEY=<set>
SUPABASE_SERVICE_KEY=<has invalid format — anon key fallback works>
PUBLIC_URL=<ngrok URL — must be updated each session>
REDDINGTON_EMAIL=pranabrbusireddy@gmail.com
BELLE_MEAD_EMAIL=sunk2400@gmail.com
```

**To start the backend:**
```bash
cd backend
source venv/bin/activate
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

**To start ngrok (separate terminal):**
```bash
ngrok http 8000
```
Then update `PUBLIC_URL` in `backend/.env` and set the ngrok URL as the Twilio voice webhook.

**Twilio webhook configuration:**
- Voice webhook URL: `{PUBLIC_URL}/api/twilio/voice/belle_mead` (POST)
- Status callback: `{PUBLIC_URL}/api/twilio/status-callback` (POST)
- SMS webhook: `{PUBLIC_URL}/api/twilio/sms-webhook` (POST)

### Known Issues
- `SUPABASE_SERVICE_KEY` has invalid JWT format — anon key fallback works fine for now
- Supabase RLS policies are permissive (`USING (true)`) — needs proper clinic isolation
- `call_logs` table doesn't have `patient_data_collected` column (parameter is passed but not written)
- `audioop` deprecated in Python 3.11, removed in 3.13
- `backend/test_gemini_live.py` is a leftover test file — can be deleted
- ngrok free tier URL changes every restart — must update `PUBLIC_URL` and Twilio webhook each time

### What Still Needs to Be Done
- [ ] **Test the full post-call extraction flow** — call Belle Mead number, verify patient data is extracted from transcript, saved to Supabase, and email is sent to clinic
- [ ] Purchase and configure Twilio number for Reddington Dental
- [ ] Frontend: clinic admin dashboard showing call logs, patient inquiries, transcripts
- [ ] Frontend: in-portal voice agent and chatbot testing interface
- [ ] Frontend: developer admin dashboard with clinic switcher
- [ ] Proper Supabase RLS policies for clinic data isolation
- [ ] HIPAA-compliant data handling review
- [ ] Production deployment (currently local + ngrok only)
