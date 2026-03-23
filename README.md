# Healix ClinicOS — Multi-Specialty Clinic AI Platform

AI-powered voice agent and clinic management platform for medical practices across India.

---

## Overview

Healix is a SaaS platform that provides:
- **AI Voice Agent (Maya)** — answers missed calls after 5 rings, collects patient information via natural conversation
- **Multi-Specialty Support** — dental, dermatology, ophthalmology, orthopedics, pediatrics, gynecology, ENT, general practice, cardiology
- **Admin Dashboard** — patient inquiries, call logs, prescriptions, WhatsApp messaging, analytics
- **Smart Prescriptions** — A5 PDF generation with specialty-aware medication templates
- **WhatsApp Notifications** — send messages and prescription PDFs to patients via Twilio WhatsApp API
- **Analytics Dashboard** — per-location KPIs, time-series charts, and breakdown visualizations
- **Multi-Tenant Architecture** — organizations with multiple clinic locations, role-based access, org-scoped data isolation

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React (Vite), deployed to Vercel |
| Backend | FastAPI (Python), local + ngrok |
| Database | Supabase (PostgreSQL with RLS) |
| Voice | Twilio Media Streams + Gemini Live API |
| Email | SendGrid |
| WhatsApp | Twilio WhatsApp Business API |
| PDF | reportlab (A5 prescriptions) |
| Charts | Recharts |
| Billing | Stripe |

## Quick Start

### Backend
```bash
cd backend
cp .env.example .env   # fill in credentials
source venv/bin/activate
pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
cp .env.example .env   # fill in credentials
npm install
npm run dev -- --port 3002
```

### Twilio (separate terminal)
```bash
ngrok http 8000
# Then update PUBLIC_URL in backend/.env and Twilio webhook URLs
```

## User Roles

| Role | Access |
|------|--------|
| `platform_admin` | Full access to all clinics, Twilio pool, billing, security |
| `org_owner` | Manages own organization and locations |
| `clinic_admin` | Manages assigned locations |
| `staff` | View access to assigned locations |

## Project Structure

```
backend/
  main.py                  # FastAPI app
  routes/                  # API endpoints
  services/                # Business logic
  middleware/               # Auth, rate limiting
  config/                  # Clinic configs
frontend/
  src/components/          # React components
  src/services/            # API clients
  src/context/             # Auth, Theme contexts
supabase/
  migrations/001-012       # Database migrations
```

## Environment Variables

See `backend/.env.example` and `frontend/.env.example` for required credentials.

Never commit `.env` files — they are git-ignored.
