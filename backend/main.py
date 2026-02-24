from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import asyncio
import json
import os
import sys
import logging

# ---- Environment ----
load_dotenv()

# ---- Logging ----
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("healix")

# ---- Path setup (allows running from backend/ or project root) ----
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from backend.agents.orchestrator import Orchestrator
    from backend.services.gemini_live_service import get_live_service
    from backend.routes.stripe_routes import router as stripe_router
    from backend.routes.twilio_routes import router as twilio_router
    from backend.routes.registration_routes import router as registration_router
    from backend.routes.org_routes import router as org_router
    from backend.routes.admin_routes import router as admin_router
except ImportError:
    from agents.orchestrator import Orchestrator
    from services.gemini_live_service import get_live_service
    from routes.stripe_routes import router as stripe_router
    from routes.twilio_routes import router as twilio_router
    from routes.registration_routes import router as registration_router
    from routes.org_routes import router as org_router
    from routes.admin_routes import router as admin_router


# ---- App ----
app = FastAPI(title="Healix.ai API", version="3.0.0")

# ---- CORS ----
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:3001",
    "https://healix.ai",
    "https://www.healix.ai",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Routers ----
app.include_router(stripe_router)
app.include_router(twilio_router, prefix="/api")
app.include_router(registration_router, prefix="/api")
app.include_router(org_router, prefix="/api")
app.include_router(admin_router, prefix="/api")

# ---- Legacy orchestrator (chat endpoint) ----
orchestrator = Orchestrator()
CALL_HISTORY = []


class ChatRequest(BaseModel):
    message: str


@app.post("/chat")
def chat(request: ChatRequest):
    response = orchestrator.process_input(request.message)
    return response


@app.post("/tts")
def text_to_speech(request: ChatRequest):
    """Generate speech from text using Gemini TTS"""
    audio_bytes = orchestrator.gemini.generate_speech(request.message)
    if audio_bytes:
        import base64
        return {"audio": base64.b64encode(audio_bytes).decode("utf-8"), "format": "wav"}
    return {"error": "TTS failed"}


@app.websocket("/ws/tts")
async def websocket_tts(websocket: WebSocket):
    """WebSocket endpoint for real-time TTS streaming via Gemini Live"""
    await websocket.accept()
    live_service = get_live_service()

    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            text = message.get("text", "")

            if not text:
                continue

            try:
                async for audio_chunk in live_service.stream_speech(text):
                    await websocket.send_json({
                        "type": "audio_chunk",
                        "data": audio_chunk,
                        "format": "pcm",
                        "sample_rate": 24000,
                    })
                await websocket.send_json({"type": "audio_end"})
            except Exception as e:
                logger.error(f"[WS] Streaming error: {e}")
                await websocket.send_json({"type": "error", "message": "Audio streaming failed"})

    except WebSocketDisconnect:
        logger.info("[WS] Client disconnected")


@app.post("/reset")
def reset():
    global orchestrator
    if orchestrator.context["transcript"]:
        CALL_HISTORY.append({
            "id": len(CALL_HISTORY) + 1,
            "timestamp": "Now",
            "patient": orchestrator.context.get("name", "Unknown"),
            "transcript": orchestrator.context["transcript"],
            "summary": "Call completed.",
        })
    orchestrator = Orchestrator()
    orchestrator.gemini.reset_conversation()
    return {"status": "reset"}


@app.get("/history")
def get_history():
    return {
        "calls": CALL_HISTORY,
        "stats": {
            "total_calls": len(CALL_HISTORY),
            "new_patients": sum(1 for c in CALL_HISTORY if c.get("patient") == "Unknown"),
            "existing_calls": len(CALL_HISTORY),
        },
    }


# ---- Health / Root ----

@app.get("/")
def read_root():
    return {"status": "Healix.ai API Running", "version": "3.0.0"}


@app.get("/health")
def health_check():
    """Global health check — validates that critical env vars are present."""
    from config.clinic_config import check_environment

    env_status = check_environment()
    all_ok = all(env_status.values())

    return {
        "status": "healthy" if all_ok else "degraded",
        "environment": env_status,
        "twilio_account": bool(os.getenv("TWILIO_ACCOUNT_SID")),
        "gemini_key": bool(os.getenv("GEMINI_API_KEY")),
        "supabase": bool(os.getenv("SUPABASE_URL")),
        "sendgrid": bool(os.getenv("SENDGRID_API_KEY")),
    }


# ---- Startup logging ----

@app.on_event("startup")
async def startup():
    from config.clinic_config import get_missing_env_vars

    missing = get_missing_env_vars()
    if missing:
        logger.warning(f"Missing environment variables: {', '.join(missing)}")
    else:
        logger.info("All required environment variables are set")

    logger.info(f"CORS allowed origins: {ALLOWED_ORIGINS}")
    logger.info("Healix.ai API started")
