# Healix ClinicOS — Project Handoff

## What This Is
AI-powered clinic management SaaS. Voice agent handles inbound patient
calls, extracts inquiries, generates prescriptions, sends WhatsApp
follow-ups. Multi-tenant — one platform, many clinics.

## Current Status
Paused as of March 2026. All features built and tested locally.
Never deployed to production. Ready to resume.

## Tech Stack
- Frontend: React + Vite, deployed on Vercel (healix-clinicos.vercel.app; old address healixdental.vercel.app still works)
- Backend: FastAPI + Python 3.12, deploy target Render (healix-api.onrender.com)
- Database: Supabase (PostgreSQL + RLS + Auth)
- Voice: Twilio Programmable Voice + Google Gemini Live
- Messaging: Twilio WhatsApp Business API
- Payments: Stripe (needs swap to Razorpay for India)
- Email: SendGrid (bypassed — EMAIL_VERIFICATION_ENABLED=false)
- PDF: reportlab (prescription generation)
- Charts: Recharts (lazy loaded)

## What Works (Verified Locally)
- Multi-tenant auth (org → location → user hierarchy)
- Clinic onboarding wizard
- AI voice agent (inbound calls → patient inquiry extraction)
- Prescription creation, PDF generation, WhatsApp delivery
- WhatsApp logs + messaging
- Analytics dashboard (5 backend endpoints + 7 Recharts charts)
- Rate limiting (slowapi, 5 req/hour on sensitive endpoints)
- Org isolation security (403 on cross-org access)
- Input validation (ringDelaySeconds 0-120)

## What Needs Doing Before India Launch
- Swap Twilio Voice → Exotel or Knowlarity
- Swap Stripe → Razorpay
- Swap Twilio WhatsApp → Gupshup or Interakt (+ Meta BSP approval)
- Rotate all API keys (current keys killed March 2026)
- Push to staging (Render + Vercel)
- SendGrid setup (flip EMAIL_VERIFICATION_ENABLED=true)

## What Needs Doing Before US Launch
- Rotate all API keys (current keys killed March 2026)
- Push to staging (Render + Vercel — Dockerfile + render.yaml ready)
- Update Twilio webhooks to Render URL
- Update Stripe webhook to Render URL
- Seed test data for analytics dashboard demo

## Database
- Supabase project: xhyjojrvxpnimjbqxtty.supabase.co
- 12 migrations applied (001-012)
- All keys invalidated — regenerate in Supabase dashboard before resuming

## Git History
Key commits on main:
- c84504c — untrack .env files
- cfafe1c — security hardening
- ba82b62 — analytics backend
- af58cf2 — analytics frontend
- dd86de5 — lazy loading
- 62714fe — MayaDental cleanup
- f715667 — email OTP bypass
- 238e3b9 — remove legacy code
- 9272de3 — multi-tenant backend
- 29e9d6f — multi-tenant frontend
- b36428a — prescriptions + WhatsApp components
- 2997ba3 — migrations 006-012
- f61845e — Dockerfile + render.yaml

## To Resume Development
1. Regenerate all API keys (Supabase, Twilio, Stripe, Gemini, SendGrid)
2. Paste new keys into backend/.env and frontend/.env
3. Run: cd backend && source venv/bin/activate && uvicorn main:app --reload
4. Run: cd frontend && npm run dev
5. Read this file for full context before continuing
