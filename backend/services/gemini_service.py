from google import genai
from google.genai import types
import os
import base64
from pathlib import Path
from dotenv import load_dotenv

class GeminiService:
    def __init__(self):
        # Check environment, then backend/.env, then frontend/.env
        if not os.environ.get("GEMINI_API_KEY"):
            # Try backend/.env (parents[1] is 'backend')
            backend_env = Path(__file__).resolve().parents[1] / '.env'
            if backend_env.exists():
                print(f"Loading environment from: {backend_env}")
                load_dotenv(dotenv_path=backend_env)

        if not os.environ.get("GEMINI_API_KEY"):
            # Try frontend/.env (parents[2] is root, then frontend)
            frontend_env = Path(__file__).resolve().parents[2] / 'frontend' / '.env'
            if frontend_env.exists():
                print(f"Loading environment from: {frontend_env}")
                load_dotenv(dotenv_path=frontend_env)
            
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            print("Warning: GEMINI_API_KEY not found in environment or .env files.")
            self.client = None
            return

        self.client = genai.Client(api_key=api_key, http_options={'api_version': 'v1alpha'})
        
        # System instruction for the dental assistant
        self.system_instruction = """
        You are a helpful and professional dental voice assistant for a dental clinic.
        Your goals are:
        1. Identify the patient's name and check if they are new or existing (ask for name if unknown).
        2. Identify their intent: Emergency (pain, broken), Checkup, Consultation, etc.
        3. If emergency, show empathy and prioritize scheduling.
        4. Collect insurance information if they are a new patient.
        5. Guide them to schedule an appointment.
        
        Keep your responses concise (suitable for voice output). 
        Do not use markdown formatting like bold or lists, as this will be read out loud.
        Be warm, professional, and empathetic.
        """
        
        # Track conversation history
        self.history = []

    def generate_response(self, user_input: str, context: dict = None) -> str:
        """Generate text response using Gemini 3 Flash for fast processing"""
        if not self.client:
            return "I'm sorry, my brain is offline (API Key missing)."

        try:
            # Build conversation with system instruction
            contents = []
            
            # Add history
            for msg in self.history:
                contents.append(msg)
            
            # Add current user message
            contents.append(user_input)
            
            response = self.client.models.generate_content(
                model="gemini-3-flash-preview",
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=self.system_instruction,
                    # thinking_level="minimal"  # Removed as it caused validation error
                )
            )
            
            # Update history
            self.history.append(user_input)
            self.history.append(response.text)
            
            return response.text
        except Exception as e:
            print(f"Gemini Error: {e}")
            return "I'm having trouble connecting to my brain right now. Please try again."

    def generate_speech(self, text: str, voice_name: str = "Puck", style: str = None) -> bytes:
        """Generate speech audio using Gemini 3 Pro TTS"""
        if not self.client:
            return None

        try:
            # Using prebuilt_voice_config for correct API usage
            speech_config = types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name=voice_name
                    )
                )
            )
            
            response = self.client.models.generate_content(
                model="gemini-2.0-flash-exp", 
                contents=text,
                config=types.GenerateContentConfig(
                    response_mime_type="audio/wav",
                    speech_config=speech_config
                )
            )
            
            # Extract audio bytes
            if hasattr(response, 'executable_ad_data') and hasattr(response.executable_ad_data, 'audio'):
                return response.executable_ad_data.audio
            # Fallback for some SDK versions
            if response.text:
                 # Sometimes it returns text if failed? No.
                 pass
            
            return None
        except Exception as e:
            print(f"TTS Error: {e}")
            return None

    def transcribe_audio(self, audio_file_path: str) -> str:
        """Transcribe audio using Gemini 3 Flash"""
        if not self.client:
            return None

        try:
            # Upload audio file
            audio_file = self.client.files.upload(path=audio_file_path)
            
            # Use Gemini 3 Flash for transcription
            response = self.client.models.generate_content(
                model="gemini-3-flash-preview",
                contents=[
                    audio_file,
                    "Transcribe this audio exactly. Be precise and include all spoken words."
                ],
                config=types.GenerateContentConfig(
                    # thinking_level="minimal" # Removed
                )
            )
            
            return response.text
        except Exception as e:
            print(f"Transcription Error: {e}")
            return None

    def reset_conversation(self):
        """Clear conversation history"""
        self.history = []
