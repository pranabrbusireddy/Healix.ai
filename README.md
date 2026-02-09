# MayaDental - Dual-Clinic Voice Agent System

AI-powered voice agent for collecting patient information for Reddington Dental and Belle Mead Dental.

---

## Overview

MayaDental is a complete dual-clinic patient inquiry system featuring:
- **Voice Agent (Maya)** - AI-powered phone assistant for collecting patient information
- **Three Separate Portals** - Reddington Admin, Belle Mead Admin, Developer Admin
- **Complete Data Isolation** - Firestore security rules ensure clinic data separation
- **Email Notifications** - Automated clinic notifications via SendGrid
- **Twilio Integration** - 5-ring delay before voice agent activation
- **In-Portal Testing** - Test voice agents and chat bots before going live

**Key Feature:** Voice agents collect patient data only - they DO NOT schedule appointments. All scheduling is handled manually by clinic staff after receiving patient information.

---

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Python 3.8+
- Firebase project
- Twilio account with phone numbers
- SendGrid account

### Installation

**1. Clone repository:**
```bash
git clone https://github.com/your-repo/MayaDental.git
cd MayaDental
```

**2. Install frontend dependencies:**
```bash
cd frontend
npm install
```

**3. Install backend dependencies:**
```bash
cd ../backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**4. Configure environment variables:**

Create `backend/.env` from template:
```bash
cp .env.example .env
# Edit .env with your credentials
```

Create `frontend/.env` from template:
```bash
cp .env.example .env
# Edit .env with your Firebase config
```

**5. Run migration script:**
```bash
cd backend
node scripts/migrate_to_dual_clinic.js
```

This creates:
- Clinic documents (reddington, belle_mead)
- Initial users (reddington_admin, bellemead_admin, developer)
- Voice flow configs

**6. Start development servers:**

Terminal 1 (Backend):
```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

**7. Access application:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

---

## Features

### 1. Three Separate Login Portals

**Reddington Dental Portal:**
- Access only Reddington patient data
- View analytics for Reddington clinic
- Test voice agent in portal
- View read-only voice script

**Belle Mead Dental Portal:**
- Access only Belle Mead patient data
- View analytics for Belle Mead clinic
- Test voice agent in portal
- View read-only voice script

**Developer Admin Portal:**
- Access both clinics' data
- Clinic switcher dropdown
- Edit voice scripts for both clinics
- View security logs
- System health monitoring

### 2. Voice Agent (Maya)

**Capabilities:**
- Greets caller with clinic name
- Collects patient information:
  - Full name (with spelling verification)
  - Phone number
  - Email address (with spelling verification)
  - Insurance provider
  - Reason for visit
- Professional and empathetic tone
- Saves data to Firestore
- Triggers email notification

**Limitations:**
- **Does NOT schedule appointments**
- **Does NOT check availability**
- **Does NOT book time slots**

**Purpose:** Data collection only. Clinic staff schedules appointments manually after receiving patient information via email.

### 3. Twilio Integration

**Call Flow:**
1. Patient calls clinic Twilio number
2. Phone rings for 5 rings (~25 seconds)
3. If unanswered, Maya (voice agent) activates
4. Maya collects patient information
5. Data saved with clinic ID
6. Email notification sent to clinic

### 4. Email Notifications

**Automatic Notifications:**
- Triggered when patient inquiry is saved
- Sent to clinic-specific email address
- Professional HTML template
- Includes all patient data
- Call metadata (duration, timestamp)

### 5. Data Isolation

**Firestore Security Rules:**
- All documents have `clinicId` field
- Clinic admins can only access own clinic data
- Developer admin can access all data
- Enforced at database level (server-side)

### 6. In-Portal Testing

**Clinic Admin Testing Tab:**
- Test voice agent before deployment
- Test chat bot functionality
- Test mode marks data as test data
- Separate view excludes test data from production

---

## User Roles

### Clinic Admin
**Permissions:**
- View own clinic's patient inquiries
- Update inquiry status (new → contacted → scheduled)
- View analytics for own clinic
- Test voice agent in portal
- View voice script (read-only)

### Developer Admin
**Permissions:**
- View both clinics' data
- Edit voice scripts for both clinics
- View security logs
- Switch between clinics
- View system health
- Access all functionality

---

## Initial Setup

### Default User Accounts

Created by migration script:

```
Username: reddington_admin
Password: temp_password_123
Role: clinic_admin
Clinic: Reddington Dental

Username: bellemead_admin
Password: temp_password_123
Role: clinic_admin
Clinic: Belle Mead Dental

Username: developer
Password: dev_password_123
Role: developer_admin
Clinic: None (can access both)
```

**IMPORTANT:** Change these passwords immediately after first login!

---

## Documentation

### 📖 Essential Guides

**Start Here:**
- **[QUICK_REFERENCE.md](QUICK_REFERENCE.md)** - ⭐ Quick reference card with essential commands
- **[README.md](README.md)** - This file - project overview and quick start

**Setup & Deployment:**
- **[PRE_DEPLOYMENT_VERIFICATION.md](PRE_DEPLOYMENT_VERIFICATION.md)** - System readiness checklist
- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Step-by-step production deployment guide
- **[PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)** - 150+ production deployment items

**Testing & Quality:**
- **[TESTING_GUIDE.md](TESTING_GUIDE.md)** - 50+ comprehensive test cases
- **[SECURITY_AUDIT.md](SECURITY_AUDIT.md)** - 60+ security checks and HIPAA compliance

**Reference:**
- **[TROUBLESHOOTING.md](TROUBLESHOOTING.md)** - 40+ common issues and solutions
- **[FIRESTORE_SCHEMA.md](FIRESTORE_SCHEMA.md)** - Complete database schema documentation
- **[CHANGELOG.md](CHANGELOG.md)** - Complete project history and changes

**Project Documentation:**
- **[PROJECT_COMPLETE.md](PROJECT_COMPLETE.md)** - Project completion summary
- **[WEEK7_COMPLETION_SUMMARY.md](WEEK7_COMPLETION_SUMMARY.md)** - Implementation summary
- **[WEEK4_SETUP.md](WEEK4_SETUP.md)** - Email and Twilio integration setup

### 🛠️ Helper Scripts

- **`dev-setup.sh`** - Automated development environment setup
- **`backend/scripts/check_environment.py`** - Environment validation
- **`backend/scripts/migrate_to_dual_clinic.js`** - Database migration

---

## Tech Stack

**Frontend:**
- React 18
- Vite
- Firebase SDK
- Lucide React (icons)
- Tailwind CSS

**Backend:**
- Python 3.8+
- FastAPI
- Firebase Admin SDK
- Twilio SDK
- SendGrid SDK
- Google Gemini API

**Infrastructure:**
- Firebase/Firestore (database)
- Twilio (phone numbers, voice streaming)
- SendGrid (email notifications)
- Google Gemini (AI voice agent)

---

## Development

### Project Structure

```
MayaDental/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   ├── context/
│   │   └── config/
│   └── package.json
├── backend/
│   ├── routes/
│   ├── services/
│   ├── middleware/
│   ├── config/
│   ├── scripts/
│   └── requirements.txt
├── firestore.rules
├── TESTING_GUIDE.md
├── DEPLOYMENT.md
├── SECURITY_AUDIT.md
└── README.md
```

---

## Security

### HIPAA Compliance

- ✅ Data encrypted at rest (Firestore)
- ✅ Data encrypted in transit (HTTPS/WSS)
- ✅ Access logging enabled
- ✅ Role-based access control
- ✅ Session timeout (24 hours)
- ✅ Password hashing (bcrypt)
- ✅ Data isolation (Firestore rules)

**See [SECURITY_AUDIT.md](SECURITY_AUDIT.md) for complete security review.**

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for complete deployment instructions.

**Quick Deploy:**

1. **Backend:** Deploy to Railway, Google Cloud Run, or self-hosted
2. **Frontend:** Deploy to Vercel, Netlify, or Firebase Hosting
3. **Configure Twilio webhooks** with production URLs
4. **Deploy Firestore rules:** `firebase deploy --only firestore:rules`

---

## Troubleshooting

### Common Issues

**Issue:** Twilio webhook returns 404
- **Solution:** Verify PUBLIC_URL in backend .env matches deployed URL

**Issue:** Email not sending
- **Solution:** Check SendGrid API key and sender verification

**Issue:** Firestore permission denied
- **Solution:** Verify security rules are deployed

**Issue:** Voice agent not responding
- **Solution:** Check Gemini API key is valid and has quota

---

## Contact

**Developer:** Claude Sonnet 4.5
**Project:** MayaDental Dual-Clinic System
**Status:** Production Ready (pending deployment)

---

**Last Updated:** 2026-01-29
**Version:** 1.0.0
**System Status:** ✅ Ready for Production Deployment
