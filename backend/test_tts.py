import os
import sys

# Add the parent directory to sys.path so we can import from backend
sys.path.append(os.getcwd())

from backend.services.gemini_service import GeminiService

def test_tts():
    print("Initializing GeminiService...")
    service = GeminiService()
    
    if not service.client:
        print("Failed to initialize client (API Key missing?)")
        return

    print("Attempting to generate speech...")
    text = "Testing audio generation."
    
    try:
        audio_data = service.generate_speech(text)
        
        if audio_data:
            print(f"Success! Generated {len(audio_data)} bytes of audio.")
            with open("test_output.wav", "wb") as f:
                f.write(audio_data)
            print("Saved to test_output.wav")
        else:
            print("Failed: No audio data returned.")
            
    except Exception as e:
        print(f"Exception during test: {e}")

if __name__ == "__main__":
    test_tts()
