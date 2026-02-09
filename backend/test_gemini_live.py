"""Quick test: connect to Gemini Live API and verify the session works."""
import asyncio, os, sys
from dotenv import load_dotenv
load_dotenv()

from google import genai
from google.genai import types

async def test():
    api_key = os.getenv("GEMINI_API_KEY")
    print(f"API key present: {bool(api_key)}", flush=True)
    print(f"API key prefix: {api_key[:10]}..." if api_key else "NO KEY", flush=True)

    client = genai.Client(api_key=api_key)

    config = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Kore")
            )
        ),
        system_instruction=types.Content(
            parts=[types.Part(text="You are a helpful dental receptionist. Say hello briefly.")]
        ),
    )

    model = "gemini-2.5-flash-native-audio-preview-12-2025"
    print(f"Connecting to model: {model}", flush=True)

    cm = client.aio.live.connect(model=model, config=config)
    print("Context manager created, entering...", flush=True)

    try:
        session = await asyncio.wait_for(cm.__aenter__(), timeout=10)
        print("SESSION CONNECTED!", flush=True)
    except asyncio.TimeoutError:
        print("TIMEOUT connecting to Gemini (10s)", flush=True)
        sys.exit(1)
    except Exception as e:
        print(f"CONNECTION ERROR: {type(e).__name__}: {e}", flush=True)
        sys.exit(1)

    # Read first few messages
    print("Listening for messages...", flush=True)
    msg_count = 0
    try:
        async for msg in session.receive():
            msg_count += 1
            fields = []
            if msg.setup_complete: fields.append("setup_complete")
            if msg.server_content: fields.append("server_content")
            if msg.tool_call: fields.append("tool_call")
            print(f"  Message #{msg_count}: {', '.join(fields) or 'empty'}", flush=True)

            if msg.setup_complete:
                print("SETUP COMPLETE - Gemini is ready!", flush=True)

            if msg.server_content and msg.server_content.model_turn:
                for part in msg.server_content.model_turn.parts:
                    if part.inline_data and part.inline_data.data:
                        print(f"  Got audio: {len(part.inline_data.data)} bytes", flush=True)
                    if part.text:
                        print(f"  Got text: {part.text[:100]}", flush=True)

            if msg_count >= 5:
                print("Got 5 messages, stopping.", flush=True)
                break
    except Exception as e:
        print(f"RECEIVE ERROR: {type(e).__name__}: {e}", flush=True)

    # Cleanup
    try:
        await cm.__aexit__(None, None, None)
        print("Session closed cleanly.", flush=True)
    except Exception as e:
        print(f"Close error (ok): {e}", flush=True)

asyncio.run(test())
