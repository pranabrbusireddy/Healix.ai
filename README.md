# Dental Voice Assistant

A professional AI-powered dental voice assistant with real-time conversation, appointment scheduling, and admin dashboard.

## 🚀 Features

- **Intelligent Conversation**: Powered by Gemini 3 Flash for natural, context-aware dialogue
- **High-Quality Voice**: Gemini 3 Pro TTS for professional, warm voice responses
- **Multi-Agent System**: Orchestrator coordinates specialized agents for name validation, insurance checking, patient management, and scheduling
- **Real-Time Simulation**: Test the assistant with voice or text input
- **Admin Dashboard**: View call history, analytics, and patient interactions
- **Premium UI**: Modern, glassmorphic dark mode design with Tailwind CSS

## 📋 Prerequisites

- Python 3.10+
- Node.js 18+
- Supabase account (free tier works)
- Google Gemini API key

## 🛠️ Setup

### 1. Database Setup (Supabase)

1. Create a free Supabase project at [supabase.com](https://supabase.com)
2. Go to SQL Editor and run the schema:
   ```bash
   # Copy the contents of backend/schema.sql into Supabase SQL Editor and execute
   ```
3. Note your Supabase URL and Service Key (found in Project Settings → API)

### 2. Backend Setup

```bash
# Navigate to project root
cd DentalVoice

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r backend/requirements.txt

# Configure environment variables
# Edit backend/.env and add:
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_service_key
GEMINI_API_KEY=your_gemini_api_key

# Start backend server
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Frontend Setup

```bash
# In a new terminal
cd frontend

# Install dependencies
npm install

# Configure environment (optional)
# Edit frontend/.env:
VITE_API_URL=http://localhost:8000

# Start development server
npm run dev
```

### 4. Access the Application

- **Simulation**: http://localhost:5173/simulation
- **Dashboard**: http://localhost:5173/dashboard
- **API Docs**: http://localhost:8000/docs

## 🏗️ Architecture

### Backend (Python + FastAPI)

```
backend/
├── main.py                 # FastAPI application & endpoints
├── agents/
│   ├── orchestrator.py     # Main conversation orchestrator
│   ├── knowledge_base.py   # Keyword detection & triage
│   └── subagents/
│       ├── name_agent.py       # Name validation & confirmation
│       ├── patient_agent.py    # Patient lookup & creation
│       ├── insurance_agent.py  # Insurance verification
│       └── scheduler_agent.py  # Appointment scheduling
└── services/
    ├── gemini_service.py   # Gemini 3 Pro/Flash integration
    └── supabase_client.py  # Database operations
```

### Frontend (React + Vite + Tailwind)

```
frontend/src/
├── App.jsx                 # Main app with routing
├── pages/
│   ├── Simulation.jsx      # Voice/text chat interface
│   └── Dashboard.jsx       # Admin analytics & history
└── services/
    └── api.js              # Backend API client
```

### Database Schema (Supabase/PostgreSQL)

- **patients**: Patient records with insurance & contact info
- **calls**: Complete call transcripts and metadata
- **appointments**: Appointment tracking (Calendly integration)
- **knowledge_base**: Dental conditions & keyword detection
- **agent_interactions**: Agent performance analytics
- **insurance_providers**: Accepted insurance list

See `backend/schema.sql` for complete schema.

## 🤖 Agent System

### Orchestrator
Routes conversation flow, manages state, and coordinates sub-agents.

### Sub-Agents
1. **Name Agent**: Validates full name, handles spelling confirmation, collects email
2. **Patient Agent**: Checks existing patient records, creates new patient profiles
3. **Insurance Agent**: Verifies insurance information
4. **Scheduler Agent**: Coordinates appointment scheduling via Calendly

### Knowledge Base
Detects keywords for emergency triage (pain, bleeding, broken) and routes accordingly.

## 🔑 Environment Variables

### Backend (`backend/.env`)
```bash
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_service_role_key
GEMINI_API_KEY=your_google_gemini_api_key
```

### Frontend (`frontend/.env`)
```bash
VITE_API_URL=http://localhost:8000
```

## 📊 API Endpoints

- `POST /chat` - Send message to AI assistant
- `POST /tts` - Generate speech from text (Gemini 3 Pro)
- `POST /reset` - Reset conversation
- `GET /history` - Get call history and stats
- `GET /` - Health check

See full API docs at http://localhost:8000/docs

## 🎨 UI Features

- **Glassmorphic Design**: Modern, premium dark mode
- **Voice Input**: Web Speech API for voice commands
- **TTS Output**: High-quality Gemini 3 Pro voice responses
- **Real-time Updates**: Live conversation flow
- **Analytics Dashboard**: Call metrics, patient stats, transcript search

## 🧪 Testing

### Simulation Test Flow

1. Navigate to `/simulation`
2. Say or type: "I have a broken tooth and it hurts"
3. Agent detects emergency and asks for name
4. Provide: "John Smith"
5. Confirm spelling: "Yes"
6. Provide email: "john@example.com"
7. Agent checks patient database
8. If new: asks for insurance
9. Directs to appointment scheduling

### Dashboard Test

1. Navigate to `/dashboard`
2. View total calls, new patients
3. Search transcripts
4. Review conversation history

## 📝 Gemini 3 Integration

This project uses the latest Gemini 3 audio APIs:

- **Gemini 3 Flash**: Fast conversational AI with minimal latency
- **Gemini 3 Pro**: High-quality TTS with natural prosody control
- **Voice Options**: Aoede (default female), Charon, Kore, Fenrir, Puck

See `geminipro.md` for detailed implementation reference.

## 📧 Contact

For questions or issues, contact: mayadentalai@gmail.com

## 🔐 Security Notes

- Never commit `.env` files
- Use Supabase RLS policies for production
- Rotate API keys regularly
- Encrypt sensitive data at rest
- Use HTTPS in production

## 🚀 Deployment

### Backend (Render/Railway)
```bash
# Set environment variables in platform dashboard
# Deploy from backend/ directory
```

### Frontend (Vercel/Netlify)
```bash
# Set VITE_API_URL to production backend URL
npm run build
# Deploy dist/ directory
```

### Database
- Supabase handles hosting automatically
- Configure RLS policies for multi-tenant access

## 📚 Documentation

- Implementation Plan: `.gemini/antigravity/brain/.../implementation_plan.md`
- Task List: `.gemini/antigravity/brain/.../task.md`
- Walkthrough: `.gemini/antigravity/brain/.../walkthrough.md`
- Gemini Reference: `geminipro.md`

## 🤝 Contributing

For questions, issues, or collaboration inquiries, contact: mayadentalai@gmail.com

## 📄 License

Proprietary - All rights reserved
# mayadentalainew
