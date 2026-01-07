from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import asyncio
import json
import os
import sys

# Add parent directory to path for imports to work on Render
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from backend.agents.orchestrator import Orchestrator
    from backend.services.gemini_live_service import get_live_service
    from backend.routes.stripe_routes import router as stripe_router
except ImportError:
    from agents.orchestrator import Orchestrator
    from services.gemini_live_service import get_live_service
    from routes.stripe_routes import router as stripe_router

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://mayadentalai.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Stripe routes
app.include_router(stripe_router)

# Global orchestrator instance for single-user simulation
orchestrator = Orchestrator()
CALL_HISTORY = []

class ChatRequest(BaseModel):
    message: str

@app.post("/chat")
def chat(request: ChatRequest):
    response = orchestrator.process_input(request.message)
    # If conversation ended or just logging steps
    # In a real app, we'd save on completion. 
    # Here we can just return the current state.
    return response

@app.post("/tts")
def text_to_speech(request: ChatRequest):
    """Generate speech from text using Gemini 3 Pro TTS"""
    audio_bytes = orchestrator.gemini.generate_speech(request.message)
    if audio_bytes:
        import base64
        return {"audio": base64.b64encode(audio_bytes).decode('utf-8'), "format": "wav"}
    return {"error": "TTS failed"}

@app.websocket("/ws/tts")
async def websocket_tts(websocket: WebSocket):
    """WebSocket endpoint for real-time TTS streaming via Gemini Live"""
    await websocket.accept()
    live_service = get_live_service()
    
    try:
        while True:
            # Receive text message from client
            data = await websocket.receive_text()
            message = json.loads(data)
            text = message.get("text", "")
            
            if not text:
                continue
            
            print(f"[WS] Received TTS request: {text[:50]}...")
            
            # Stream audio chunks back to client
            try:
                async for audio_chunk in live_service.stream_speech(text):
                    await websocket.send_json({
                        "type": "audio_chunk",
                        "data": audio_chunk,
                        "format": "pcm",
                        "sample_rate": 24000
                    })
                
                # Signal end of audio
                await websocket.send_json({"type": "audio_end"})
                
            except Exception as e:
                print(f"[WS] Streaming error: {e}")
                await websocket.send_json({"type": "error", "message": str(e)})
                
    except WebSocketDisconnect:
        print("[WS] Client disconnected")

@app.post("/reset")
def reset():
    global orchestrator
    # Archive current if it has content
    if orchestrator.context["transcript"]:
        CALL_HISTORY.append({
            "id": len(CALL_HISTORY) + 1,
            "timestamp": "Now",
            "patient": orchestrator.context.get("name", "Unknown"),
            "transcript": orchestrator.context["transcript"],
            "summary": "Call completed." # Placeholder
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
            "new_patients": sum(1 for c in CALL_HISTORY if c.get("patient") == "Unknown"), # logic stub
            "existing_calls": len(CALL_HISTORY)
        }
    }

@app.get("/")
def read_root():
    return {"status": "Dental Voice Assistant Backend Running"}

