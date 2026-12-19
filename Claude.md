# Healix ClinicOS — Project Handoff

## What This Is
AI-powered clinic management SaaS. Voice agent handles inbound patient
calls, extracts inquiries, generates prescriptions, sends WhatsApp
follow-ups. Multi-tenant — one platform, many clinics.

## Current Status
In development. The website is live on Vercel. The backend isn't deployed yet.
No phone, WhatsApp or email provider is connected, so Maya can't take real calls.

## Tech Stack
- Frontend: React + Vite, deployed on Vercel (healix-clinicos.vercel.app; old address healixdental.vercel.app still works)
- Backend: FastAPI + Python 3.12, deploy target Render (healix-api.onrender.com)
- Database: Supabase (PostgreSQL + RLS + Auth)
- Voice: Google Gemini Live (phone provider to be connected; Exotel is the leading option)
- Messaging: WhatsApp (provider to be connected in services/whatsapp_service.py `_send`)
- Payments: Stripe subscriptions in rupees (Razorpay undecided)
- Email: any SMTP provider (off until SMTP_* is set; EMAIL_VERIFICATION_ENABLED=false)
- PDF: reportlab (prescription generation)
- Charts: Recharts (lazy loaded)

## What Works
- Any clinic can sign up, set up its locations, and sign in (tested on the real database)
- Prescriptions and PDFs, analytics dashboard, call logs, role and org isolation
- Maya's audio bridge (gemini_live_bridge.py) and after-call saving (call_service.finish_call),
  both independent of the phone provider

## What Needs Doing Before Launch
- Connect a phone provider: a route that streams audio through GeminiLiveBridge, then calls finish_call
- Connect a WhatsApp provider
- Set up an email provider, then EMAIL_VERIFICATION_ENABLED=true
- Add Stripe keys and webhook (STRIPE_SETUP.md)
- Deploy the backend (Dockerfile + render.yaml ready)

## Database
- Supabase project: yktujzmdktnpjsmekhgc (Mumbai)
- supabase/migrations holds every applied migration. Never edit an applied one; add a new one.

## Git History
Key commits on main:
- c84504c — untrack .env files
- cfafe1c — security hardening
- ba82b62 — analytics backend
- af58cf2 — analytics frontend
- dd86de5 — lazy loading
- f715667 — email OTP bypass
- 238e3b9 — remove legacy code
- 9272de3 — multi-tenant backend
- 29e9d6f — multi-tenant frontend
- b36428a — prescriptions + WhatsApp components
- 2997ba3 — migrations 006-012
- f61845e — Dockerfile + render.yaml

## To Run Locally
1. Fill in backend/.env and frontend/.env from the .env.example files
2. cd backend && source venv/bin/activate && uvicorn main:app --reload
3. cd frontend && npm run dev
