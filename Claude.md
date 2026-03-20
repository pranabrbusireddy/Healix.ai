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

## IMPLEMENTATION PROGRESS (as of 2026-02-25)

### What Has Been Built

#### Twilio Voice Agent Pipeline — WORKING
The full Twilio → WebSocket → Gemini Live API → Voice pipeline is built and tested. A successful 139-second test call was completed where Maya greeted the caller, collected name (Kiran Reddy), email, and insurance (Sigma).

**Architecture:**
- Twilio incoming call → POST `/api/twilio/voice/{location_id}` → returns TwiML with 25s pause (5-ring delay) + Media Stream connect
- Twilio Media Stream → WebSocket `/api/twilio/voice-stream/{location_id}` → bidirectional audio
- Audio: μ-law 8kHz (Twilio) ↔ PCM 16kHz/24kHz (Gemini) via `audioop`
- Post-call: `gemini-2.5-flash` text model extracts structured patient JSON from transcript → saves to Supabase → sends email to clinic
- **Call recording**: Twilio REST API starts recording in parallel with Media Stream → recording URL fetched post-call → stored in DB → proxied to browser via `/api/twilio/recording/{call_sid}`

**Key files (backend):**
| File | Status | Purpose |
|------|--------|---------|
| `backend/services/gemini_live_bridge.py` | ✅ Complete | Bridges Twilio Media Streams ↔ Gemini Live API. Audio conversion, session management, post-call transcript extraction |
| `backend/routes/twilio_routes.py` | ✅ Complete | Webhook handlers: `/voice/{location_id}`, `/voice-direct/{location_id}`, `/voice-stream/{location_id}` (WebSocket), `/voice/k/{agent_key}`, `/voice-stream/k/{agent_key}`, `/status-callback`, `/sms-webhook`, `/recording/{call_sid}` (proxy), `/health` |
| `backend/routes/admin_routes.py` | ✅ Complete | Platform admin API: clinic management, Twilio pool, billing, stats |
| `backend/routes/registration_routes.py` | ✅ Complete | Clinic self-registration (org + location + voice config + user) |
| `backend/routes/stripe_routes.py` | ✅ Complete | Stripe webhook handler for billing events |
| `backend/services/supabase_service.py` | ✅ Complete | Server-side DB writes: patient inquiries (with recording_url), call logs (with recording_url), email logs, orgs, locations |
| `backend/services/email_service.py` | ✅ Complete | SendGrid email notifications with HTML template |
| `backend/services/twilio_service.py` | ✅ Complete | TwiML generation, `start_call_recording()`, `get_call_recording_url()`, SMS sending |
| `backend/services/twilio_provisioning_service.py` | ✅ Complete | Twilio number search/purchase/configure/release, pool management |
| `backend/services/voice_config_service.py` | ✅ Complete | Voice agent system instructions per clinic (Supabase + hardcoded fallback) |
| `backend/services/stripe_service.py` | ✅ Complete | Stripe billing integration |
| `backend/config/clinic_config.py` | ✅ Complete | Location configs with `get_location()`, `get_location_by_agent_key()`, `get_location_by_twilio_number()`, includes `whatsapp_number` |
| `backend/services/prescription_service.py` | ✅ Complete | Prescription CRUD + A5 PDF generation (reportlab). Methods: `create_prescription`, `get_prescription`, `update_prescription`, `list_prescriptions`, `get_specialty_templates`, `generate_pdf` |
| `backend/routes/prescription_routes.py` | ✅ Complete | 7 endpoints: POST create, GET single, GET pdf, GET pdf/public (signed token), GET list by location, PUT update, GET templates |
| `backend/services/whatsapp_service.py` | ✅ Complete | WhatsApp via Twilio (`whatsapp:` prefix). Send text/template/media, prescription PDF delivery, message logging, status updates, cost estimation, HMAC token generation/verification |
| `backend/routes/whatsapp_routes.py` | ✅ Complete | 6 endpoints: POST send, POST send-prescription, GET logs, POST webhook (Twilio status callbacks), POST incoming (patient messages), GET templates |
| `backend/main.py` | ✅ Complete | FastAPI app with CORS, all route registrations (including prescription_router, whatsapp_router), startup logging |

**Key files (frontend):**
| File | Status | Purpose |
|------|--------|---------|
| `frontend/src/components/HomePage.jsx` | ✅ Complete | Landing page: hero, features, languages, "Built for India" section, demo agent, testimonials, FAQ |
| `frontend/src/components/LandingPage.jsx` | ✅ Complete | Auth page (sign in/signup) with `?mode=` query param support |
| `frontend/src/components/DemoAgent.jsx` | ✅ Complete | Browser-based Gemini Live voice demo (no backend needed) |
| `frontend/src/components/ClinicAdminDashboard.jsx` | ✅ Complete | Clinic portal: Overview, Patient Inquiries, Call Logs, **Prescriptions**, **WhatsApp** (conditional), Analytics, Testing, Voice Script, Billing tabs |
| `frontend/src/components/DeveloperAdminDashboard.jsx` | ✅ Complete | Platform admin: Overview, Clinics, Twilio Numbers, Billing, **Call Logs**, Location Data, Analytics, Voice Scripts, Security, System Health tabs |
| `frontend/src/components/PatientInquiryTable.jsx` | ✅ Complete | Searchable/filterable inquiry table with **row click → detail modal**, transcript search |
| `frontend/src/components/InquiryDetailModal.jsx` | ✅ Complete | Patient info, **audio player** (recording playback via proxy), **transcript viewer** with keyword search + highlighting, MP3 download, **Send WhatsApp** button, **Create Prescription** button |
| `frontend/src/components/CallLogsTab.jsx` | ✅ Complete | Call log table with stats, **inline transcript expansion**, audio player per call |
| `frontend/src/components/ClinicAnalytics.jsx` | ✅ Complete | KPI cards: total/new/contacted/scheduled inquiry counts |
| `frontend/src/components/VoiceAgentLite.jsx` | ✅ Complete | In-portal voice agent testing (Gemini Live from browser) |
| `frontend/src/components/ChatBot.jsx` | ✅ Complete | Text chatbot with Gemini function calling for data collection |
| `frontend/src/components/VoiceScriptEditor.jsx` | ✅ Complete | Developer tool to edit voice agent system instructions |
| `frontend/src/components/SecurityLogs.jsx` | ✅ Complete | Security event log viewer |
| `frontend/src/components/admin/ClinicManagement.jsx` | ✅ Complete | Manage clinic organizations and locations |
| `frontend/src/components/admin/TwilioNumberPool.jsx` | ✅ Complete | Twilio number inventory and assignment |
| `frontend/src/components/admin/BillingOverview.jsx` | ✅ Complete | Billing dashboard |
| `frontend/src/components/PrescriptionForm.jsx` | ✅ Complete | Modal form for creating/editing prescriptions. Pre-fills from inquiry. Specialty-aware medication autocomplete. Doctor info persisted in localStorage. Save Draft / Finalize buttons |
| `frontend/src/components/PrescriptionList.jsx` | ✅ Complete | Paginated prescription table (Date, Patient, Doctor, Diagnosis, Status). Actions: View PDF, Edit (draft), **Send via WhatsApp** (finalized). Search filter |
| `frontend/src/components/PrescriptionViewer.jsx` | ✅ Complete | Modal with iframe PDF viewer. Download + Print buttons |
| `frontend/src/components/SendWhatsAppModal.jsx` | ✅ Complete | Dual-mode modal: send freeform/template WhatsApp to inquiry patient OR send prescription PDF via WhatsApp. Template picker with variable fill |
| `frontend/src/components/WhatsAppLogsTab.jsx` | ✅ Complete | WhatsApp message log table for location. Summary cards (total, sent, delivered, failed). Direction/status filters. Pagination |
| `frontend/src/services/prescriptionService.js` | ✅ Complete | 6 functions: `createPrescription`, `getPrescription`, `updatePrescription`, `getPrescriptionPdf`, `listPrescriptions`, `getSpecialtyTemplates` |
| `frontend/src/services/whatsappService.js` | ✅ Complete | 4 functions: `sendWhatsApp`, `sendPrescriptionWhatsApp`, `getWhatsAppLogs`, `getWhatsAppTemplates` |
| `frontend/src/services/inquiryService.js` | ✅ Complete | Patient inquiry CRUD + `getCallLogsByLocation()` + camelCase mapping (includes `recordingUrl`, `callId`) |
| `frontend/src/context/AuthContext.jsx` | ✅ Complete | Auth with role-based routing, `allOrgs` for platform admin, `locations` includes `whatsapp_number` |
| `frontend/src/context/ThemeContext.jsx` | ✅ Complete | Light/dark mode theme system |

### Database Schema (Supabase)

**Migrations:**
| Migration | Purpose |
|-----------|---------|
| `001_initial_schema.sql` | Original dual-clinic schema |
| `002_create_admin_user.sql` | Admin user creation |
| `003_verify_all_tables.sql` | Schema verification |
| `004_saas_multi_tenant.sql` | Multi-tenant: organizations, clinic_locations, updated users/inquiries/call_logs |
| `005_onboarding_and_billing.sql` | Onboarding events, twilio_number_pool, agent_key, agent_status, Stripe fields |
| `006_specialty_configs.sql` | Specialty configs with prescription_templates, diagnosis_codes, chief_complaints |
| `007_verification_system.sql` | Email/phone verification for onboarding |
| `008_onboarding_fixes.sql` | Onboarding flow fixes |
| `009_location_slug_unique.sql` | Unique constraint on location slugs |
| `010_multi_location_enhancement.sql` | Adds `business_hours`, `whatsapp_number`, `timezone`, `specialty_key` to clinic_locations |
| `011_prescriptions_table.sql` | ✅ Prescriptions table with doctor/patient info, medications JSONB, WhatsApp delivery tracking |
| `012_whatsapp_logs.sql` | ✅ WhatsApp message logs with direction, type, status, cost tracking, FK to inquiries/prescriptions |

**Key Tables:**
- `organizations` — Billing entities with status (pending_setup/active/suspended/cancelled), Stripe fields, `specialty_key`
- `clinic_locations` — Physical locations with twilio_number, agent_key, agent_status, webhook_configured, `whatsapp_number`, `business_hours`, `timezone`
- `users` — Roles: platform_admin, org_owner, clinic_admin, staff
- `patient_inquiries` — Voice/chat data collection (name, email, phone, insurance, reason, transcript JSONB, recording_url, call_id)
- `call_logs` — Inbound calls (call_sid, from_number, duration, transcript JSONB, recording_url, patient_data_collected)
- `chat_logs` — Text chat sessions
- `email_logs` — Email delivery records
- `voice_flow_configs` — Per-location AI system instructions
- `security_logs` — Login/access events
- `twilio_number_pool` — Available/assigned phone numbers
- `onboarding_events` — Clinic setup audit trail
- `specialty_configs` — Per-specialty prescription templates, diagnosis codes, chief complaints (9 specialties seeded)
- `prescriptions` — Prescription records with doctor/patient info, medications JSONB, WhatsApp delivery tracking (`whatsapp_sent`, `whatsapp_sent_at`, `whatsapp_message_sid`). Status: draft/finalized/sent/cancelled
- `whatsapp_logs` — WhatsApp message history per location. Direction: outbound/inbound. Type: text/template/media/prescription_pdf. Status: queued/sent/delivered/read/failed/received. Tracks `estimated_cost` per message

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

**Call Recording:**
- Recording is started via Twilio REST API (`client.calls(sid).recordings.create()`) — NOT TwiML `<Record>` (incompatible with `<Connect><Stream>`)
- `start_call_recording()` called on WebSocket `start` event via `asyncio.to_thread()` (Twilio SDK is synchronous)
- Recording URL fetched post-call via `get_call_recording_url()` also wrapped in `asyncio.to_thread()`
- Recording URL stored in both `patient_inquiries.recording_url` and `call_logs.recording_url`
- Status callback also captures `RecordingUrl` as fallback
- Browser access via proxy endpoint `GET /api/twilio/recording/{call_sid}` — fetches from Twilio with auth credentials using `httpx`
- **Transcripts only contain Maya's side** (`role: "assistant"`). Caller speech is NOT transcribed in real-time by Gemini native audio.

**Post-Call Flow (in `twilio_routes.py` finally block):**
1. Close Gemini session
2. Wait 3s for Twilio to finalize recording
3. Fetch recording URL from Twilio API
4. Extract patient data from transcript using `gemini-2.5-flash` text model
5. Save patient inquiry to Supabase (with recording_url)
6. Send email notification to clinic via SendGrid
7. Log email in `email_logs` table
8. Save call log to Supabase (with recording_url)

### Deployment

**Frontend:** Deployed to Vercel at **https://healixdental.vercel.app**
- Vercel project name: `healixdental`
- Env vars set via `vercel env add`: `VITE_GEMINI_API_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL` defaults to `http://localhost:8000` — recording proxy only works when backend is running
- Deploy command: `cd frontend && vercel --prod --yes`
- Deployment protection is OFF (public access)

**Backend:** Local only (FastAPI + ngrok)
- Not deployed to any cloud service yet
- ngrok URL changes every restart — must update `PUBLIC_URL` and Twilio webhook

**Platform Admin Login:**
- Credentials stored in password manager (never commit to repo)
- Role: `platform_admin`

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
- WhatsApp status callback: `{PUBLIC_URL}/api/whatsapp/webhook` (POST)
- WhatsApp incoming messages: `{PUBLIC_URL}/api/whatsapp/incoming` (POST)

**Backend dependencies (`backend/requirements.txt`):**
- `reportlab>=4.0.0` — A5 PDF generation for prescriptions (free, BSD license)

### Known Issues
- `SUPABASE_SERVICE_KEY` has invalid JWT format — anon key fallback works fine for now
- Supabase RLS policies are correctly org-scoped via `auth_user_org_id()` helper function (migration 006). All data tables enforce `org_id = auth_user_org_id() OR is_platform_admin()`. No permissive `USING (true)` policies remain on user-facing tables.
- `audioop` deprecated in Python 3.11, removed in 3.13
- ngrok free tier URL changes every restart — must update `PUBLIC_URL` and Twilio webhook each time
- Recording proxy (`/api/twilio/recording/{call_sid}`) requires backend running — won't work on Vercel-only deployment
- Transcripts only contain Maya's utterances (Gemini native audio doesn't return caller speech as text)
- WhatsApp requires Twilio WhatsApp Business sender to be approved (sandbox works for testing)
- WhatsApp prescription PDF delivery requires `PUBLIC_URL` to be publicly accessible (HMAC-signed URL, 5-min TTL)

### Phase 3 Implementation Progress (as of 2026-03-18)

**Feature B — Smart Prescription PDF Generator: ✅ COMPLETE**
- Migration 011: `prescriptions` table with doctor/patient info, medications JSONB, WhatsApp fields
- Backend: `prescription_service.py` (CRUD + A5 PDF via reportlab), `prescription_routes.py` (7 endpoints)
- Frontend: `PrescriptionForm.jsx`, `PrescriptionList.jsx`, `PrescriptionViewer.jsx`, `prescriptionService.js`
- Dashboard integration: Prescriptions tab in ClinicAdminDashboard, "Create Prescription" button in InquiryDetailModal
- End-to-end tested: 14 service-layer tests passed, HTTP API tests passed, frontend build passed

**Feature A — WhatsApp Notification Engine: ✅ COMPLETE**
- Migration 012: `whatsapp_logs` table with direction/type/status/cost tracking
- Backend: `whatsapp_service.py` (send text/template/media, prescription PDF delivery, logging, HMAC tokens), `whatsapp_routes.py` (6 endpoints)
- Frontend: `SendWhatsAppModal.jsx`, `WhatsAppLogsTab.jsx`, `whatsappService.js`
- Dashboard integration: WhatsApp tab (conditional on `whatsapp_number`), "Send WhatsApp" buttons in InquiryDetailModal + PrescriptionList
- End-to-end tested: service-layer + HTTP route tests passed, frontend build passed

**Feature C — Multi-location Enhancement: ✅ COMPLETE (done before Phase 3)**
- Migration 010: Added `business_hours`, `whatsapp_number`, `timezone`, `specialty_key` to clinic_locations

### What Still Needs to Be Done
- [x] ~~WhatsApp Business integration~~ ✅ Complete
- [x] ~~Smart Prescription PDF Generator~~ ✅ Complete
- [ ] Purchase and configure Twilio number for Reddington Dental
- [x] ~~Proper Supabase RLS policies for clinic data isolation~~ ✅ Already done in migration 006 + app-level org checks added
- [ ] HIPAA-compliant data handling review
- [ ] Production backend deployment (currently local + ngrok only)
- [ ] Twilio WhatsApp Business sender approval (currently sandbox only)
- [ ] Multi-language voice agent support (11 Indian languages advertised on landing page)
- [ ] SMS notifications (two-way)
- [ ] Smart reports & CSV export
- [ ] Automated follow-up workflows
- [ ] AI call quality scoring
