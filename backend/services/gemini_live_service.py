"""
Gemini Live Service for Real-Time Audio Streaming
Uses WebSocket connection to Gemini Live API for sub-500ms latency audio generation.
"""

import asyncio
import os
import base64
from pathlib import Path
from google import genai
from google.genai import types
from dotenv import load_dotenv


class GeminiLiveService:
    """Service for real-time audio streaming via Gemini Live API"""
    
    MODEL_ID = "gemini-2.5-flash-native-audio-preview-12-2025"
    
    def __init__(self):
        # Load environment variables
        if not os.environ.get("GEMINI_API_KEY"):
            backend_env = Path(__file__).resolve().parents[1] / '.env'
            if backend_env.exists():
                load_dotenv(dotenv_path=backend_env)
        
        self.api_key = os.environ.get("GEMINI_API_KEY")
        if not self.api_key:
            print("Warning: GEMINI_API_KEY not found for Live service")
            self.client = None
        else:
            # Use v1alpha for Live API access
            self.client = genai.Client(
                api_key=self.api_key, 
                http_options={'api_version': 'v1alpha'}
            )
    
    async def stream_speech(self, text: str):
        """
        Stream audio chunks for the given text.
        Yields base64-encoded audio chunks as they arrive.
        """
        if not self.client:
            print("[Live] No client available")
            return
        
        try:
            print(f"[Live] Connecting to Gemini Live for: {text[:50]}...")
            
            async with self.client.aio.live.connect(model=self.MODEL_ID) as session:
                # Send text prompt to generate speech
                await session.send(text, end_of_turn=True)
                
                print("[Live] Waiting for audio response...")
                
                # Receive audio chunks
                async for message in session:
                    if message.server_content:
                        # Check for audio data in model turn
                        if hasattr(message.server_content, 'model_turn') and message.server_content.model_turn:
                            for part in message.server_content.model_turn.parts:
                                if hasattr(part, 'inline_data') and part.inline_data:
                                    audio_data = part.inline_data.data
                                    if audio_data:
                                        # Encode as base64 for JSON transmission
                                        audio_b64 = base64.b64encode(audio_data).decode('utf-8')
                                        print(f"[Live] Yielding {len(audio_data)} bytes of audio")
                                        yield audio_b64
                        
                        # Check if turn is complete
                        if hasattr(message.server_content, 'turn_complete') and message.server_content.turn_complete:
                            print("[Live] Turn complete")
                            break
                            
        except Exception as e:
            print(f"[Live] Error: {e}")
            raise


# Singleton instance
_live_service = None

def get_live_service() -> GeminiLiveService:
    """Get or create the singleton live service instance"""
    global _live_service
    if _live_service is None:
        _live_service = GeminiLiveService()
    return _live_service
