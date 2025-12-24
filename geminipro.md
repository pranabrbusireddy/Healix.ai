As of late 2025, Google has unified its audio capabilities into the Gemini 3 series and the Gemini 2.5 Flash Native Audio models.[1] These models are implemented using the google-genai SDK or the Vertex AI SDK.

Below is the Python code to implement each specific use case:

1. High-Quality Speech Generation (Gemini 3 Pro TTS)
This model uses the Chirp 3 HD engine.[2] You can now use natural language to control "prosody" (emotion, pacing, and tone).[2][3][4]

code
Python

download

content_copy

expand_less
from google import genai
from google.genai import types

client = genai.Client(api_key="YOUR_API_KEY")

# Gemini 3 Pro supports 'audio' as a response modality
response = client.models.generate_content(
    model="gemini-3-pro-preview",
    contents="Tell a short story about a lost robot in a rainy city.",
    config=types.GenerateContentConfig(
        # Set response_mime_type to audio to trigger TTS
        response_mime_type="audio/wav", 
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                # Prebuilt voices: 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'
                voice_name="Puck",
                # New for Gemini 3: Natural language style control
                text_to_speech_style="Slow-paced, whispery, and slightly mysterious"
            )
        )
    )
)

# Save the generated audio
with open("output_story.wav", "wb") as f:
    f.write(response.executable_ad_data.audio) # Access the raw audio bytes
2. High-Speed Transcription (Gemini 3 Flash)
Gemini 3 Flash is the "workhorse" for audio understanding. It can handle up to 8.4 hours of audio in a single prompt and perform transcription with the lowest Word Error Rate (WER).

code
Python

download

content_copy

expand_less
from google import genai

client = genai.Client(api_key="YOUR_API_KEY")

# Upload the audio file to the Files API first
audio_file = client.files.upload(path="lecture_recording.mp3")

# Use Gemini 3 Flash for transcription and summarization
response = client.models.generate_content(
    model="gemini-3-flash-preview",
    contents=[
        audio_file,
        "Transcribe this audio exactly. Include speaker labels and timestamps for every 30 seconds."
    ],
    config=types.GenerateContentConfig(
        # 'minimal' thinking level reduces latency for simple transcription
        thinking_level="minimal" 
    )
)

print(response.text)
3. Real-Time Interactive Voice (Gemini Live API)
This uses a WebSocket connection to provide sub-500ms latency. It "hears" and "speaks" natively without an intermediate text step, allowing it to sense emotion and be interrupted.

code
Python

download

content_copy

expand_less
import asyncio
from google import genai

async def run_gemini_live():
    client = genai.Client(api_key="YOUR_API_KEY", http_options={'api_version': 'v1alpha'})
    
    # Use the dedicated Native Audio model
    model_id = "gemini-2.5-flash-native-audio-preview-12-2025"
    
    async with client.aio.models.live_connect(model=model_id) as session:
        # Task 1: Receive audio and text from Gemini
        async def receive_loop():
            async for message in session:
                if message.server_content:
                    # 'audio' contains the raw 24kHz PCM chunks
                    if message.server_content.model_turn.parts[0].inline_data:
                        audio_data = message.server_content.model_turn.parts[0].inline_data.data
                        # Send this to your speakers/audio buffer
                        print(f"Received {len(audio_data)} bytes of audio.")
                
                if message.server_content.turn_complete:
                    print("Gemini finished speaking.")

        # Task 2: Send your microphone audio (16kHz PCM16)
        async def send_loop():
            # In a real app, you would stream raw bytes from your mic here
            # session.send(input_audio_bytes, end_of_turn=False)
            pass

        await asyncio.gather(receive_loop(), send_loop())

asyncio.run(run_gemini_live())
Key Differences for Implementation:
Gemini 3 Pro: Best for complex logic + TTS. Use it when you need the model to "think" before generating high-quality speech.
Gemini 3 Flash: Best for bulk transcription. It is optimized for cost and processing hours of audio files efficiently.
Gemini Live (2.5 Flash Native): This is only for real-time conversation. It does not support file uploads; it is designed for a continuous stream of raw audio bytes over WebSockets.
Sources
help
google.com
youtube.com
blog.google
google.dev
google.dev
ai-sdk.dev
googleblog.com
googleblog.com
Google Search Suggestions
Display of Search Suggestions is required when using Grounding with Google Search. Learn more

Google Gemini 3 Pro Gemini 3 Flash documentation 2025
how to use Gemini 3 for speech to text and text to speech API
Gemini 2.5 Flash Native Audio real-time voice API code sample
Gemini 3 Pro TTS Gemini 3 Flash API implementation code

As of late 2025, Google has unified its audio capabilities into the Gemini 3 series and the Gemini 2.5 Flash Native Audio models.[1] These models are implemented using the google-genai SDK or the Vertex AI SDK.

Below is the Python code to implement each specific use case:

1. High-Quality Speech Generation (Gemini 3 Pro TTS)
This model uses the Chirp 3 HD engine.[2] You can now use natural language to control "prosody" (emotion, pacing, and tone).[2][3][4]

code
Python

download

content_copy

expand_less
from google import genai
from google.genai import types

client = genai.Client(api_key="YOUR_API_KEY")

# Gemini 3 Pro supports 'audio' as a response modality
response = client.models.generate_content(
    model="gemini-3-pro-preview",
    contents="Tell a short story about a lost robot in a rainy city.",
    config=types.GenerateContentConfig(
        # Set response_mime_type to audio to trigger TTS
        response_mime_type="audio/wav", 
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                # Prebuilt voices: 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'
                voice_name="Puck",
                # New for Gemini 3: Natural language style control
                text_to_speech_style="Slow-paced, whispery, and slightly mysterious"
            )
        )
    )
)

# Save the generated audio
with open("output_story.wav", "wb") as f:
    f.write(response.executable_ad_data.audio) # Access the raw audio bytes
2. High-Speed Transcription (Gemini 3 Flash)
Gemini 3 Flash is the "workhorse" for audio understanding. It can handle up to 8.4 hours of audio in a single prompt and perform transcription with the lowest Word Error Rate (WER).

code
Python

download

content_copy

expand_less
from google import genai

client = genai.Client(api_key="YOUR_API_KEY")

# Upload the audio file to the Files API first
audio_file = client.files.upload(path="lecture_recording.mp3")

# Use Gemini 3 Flash for transcription and summarization
response = client.models.generate_content(
    model="gemini-3-flash-preview",
    contents=[
        audio_file,
        "Transcribe this audio exactly. Include speaker labels and timestamps for every 30 seconds."
    ],
    config=types.GenerateContentConfig(
        # 'minimal' thinking level reduces latency for simple transcription
        thinking_level="minimal" 
    )
)

print(response.text)
3. Real-Time Interactive Voice (Gemini Live API)
This uses a WebSocket connection to provide sub-500ms latency. It "hears" and "speaks" natively without an intermediate text step, allowing it to sense emotion and be interrupted.

code
Python

download

content_copy

expand_less
import asyncio
from google import genai

async def run_gemini_live():
    client = genai.Client(api_key="YOUR_API_KEY", http_options={'api_version': 'v1alpha'})
    
    # Use the dedicated Native Audio model
    model_id = "gemini-2.5-flash-native-audio-preview-12-2025"
    
    async with client.aio.models.live_connect(model=model_id) as session:
        # Task 1: Receive audio and text from Gemini
        async def receive_loop():
            async for message in session:
                if message.server_content:
                    # 'audio' contains the raw 24kHz PCM chunks
                    if message.server_content.model_turn.parts[0].inline_data:
                        audio_data = message.server_content.model_turn.parts[0].inline_data.data
                        # Send this to your speakers/audio buffer
                        print(f"Received {len(audio_data)} bytes of audio.")
                
                if message.server_content.turn_complete:
                    print("Gemini finished speaking.")

        # Task 2: Send your microphone audio (16kHz PCM16)
        async def send_loop():
            # In a real app, you would stream raw bytes from your mic here
            # session.send(input_audio_bytes, end_of_turn=False)
            pass

        await asyncio.gather(receive_loop(), send_loop())

asyncio.run(run_gemini_live())
Key Differences for Implementation:
Gemini 3 Pro: Best for complex logic + TTS. Use it when you need the model to "think" before generating high-quality speech.
Gemini 3 Flash: Best for bulk transcription. It is optimized for cost and processing hours of audio files efficiently.
Gemini Live (2.5 Flash Native): This is only for real-time conversation. It does not support file uploads; it is designed for a continuous stream of raw audio bytes over WebSockets.
Sources
help
google.com
youtube.com
blog.google
google.dev
google.dev
ai-sdk.dev
googleblog.com
googleblog.com
Google Search Suggestions
Display of Search Suggestions is required when using Grounding with Google Search. Learn more

Google Gemini 3 Pro Gemini 3 Flash documentation 2025
how to use Gemini 3 for speech to text and text to speech API
Gemini 2.5 Flash Native Audio real-time voice API code sample
Gemini 3 Pro TTS Gemini 3 Flash API implementation code


As of late 2025, Google has unified its audio capabilities into the Gemini 3 series and the Gemini 2.5 Flash Native Audio models.[1] These models are implemented using the google-genai SDK or the Vertex AI SDK.

Below is the Python code to implement each specific use case:

1. High-Quality Speech Generation (Gemini 3 Pro TTS)
This model uses the Chirp 3 HD engine.[2] You can now use natural language to control "prosody" (emotion, pacing, and tone).[2][3][4]

code
Python

download

content_copy

expand_less
from google import genai
from google.genai import types

client = genai.Client(api_key="YOUR_API_KEY")

# Gemini 3 Pro supports 'audio' as a response modality
response = client.models.generate_content(
    model="gemini-3-pro-preview",
    contents="Tell a short story about a lost robot in a rainy city.",
    config=types.GenerateContentConfig(
        # Set response_mime_type to audio to trigger TTS
        response_mime_type="audio/wav", 
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                # Prebuilt voices: 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'
                voice_name="Puck",
                # New for Gemini 3: Natural language style control
                text_to_speech_style="Slow-paced, whispery, and slightly mysterious"
            )
        )
    )
)

# Save the generated audio
with open("output_story.wav", "wb") as f:
    f.write(response.executable_ad_data.audio) # Access the raw audio bytes
2. High-Speed Transcription (Gemini 3 Flash)
Gemini 3 Flash is the "workhorse" for audio understanding. It can handle up to 8.4 hours of audio in a single prompt and perform transcription with the lowest Word Error Rate (WER).

code
Python

download

content_copy

expand_less
from google import genai

client = genai.Client(api_key="YOUR_API_KEY")

# Upload the audio file to the Files API first
audio_file = client.files.upload(path="lecture_recording.mp3")

# Use Gemini 3 Flash for transcription and summarization
response = client.models.generate_content(
    model="gemini-3-flash-preview",
    contents=[
        audio_file,
        "Transcribe this audio exactly. Include speaker labels and timestamps for every 30 seconds."
    ],
    config=types.GenerateContentConfig(
        # 'minimal' thinking level reduces latency for simple transcription
        thinking_level="minimal" 
    )
)

print(response.text)
3. Real-Time Interactive Voice (Gemini Live API)
This uses a WebSocket connection to provide sub-500ms latency. It "hears" and "speaks" natively without an intermediate text step, allowing it to sense emotion and be interrupted.

code
Python

download

content_copy

expand_less
import asyncio
from google import genai

async def run_gemini_live():
    client = genai.Client(api_key="YOUR_API_KEY", http_options={'api_version': 'v1alpha'})
    
    # Use the dedicated Native Audio model
    model_id = "gemini-2.5-flash-native-audio-preview-12-2025"
    
    async with client.aio.models.live_connect(model=model_id) as session:
        # Task 1: Receive audio and text from Gemini
        async def receive_loop():
            async for message in session:
                if message.server_content:
                    # 'audio' contains the raw 24kHz PCM chunks
                    if message.server_content.model_turn.parts[0].inline_data:
                        audio_data = message.server_content.model_turn.parts[0].inline_data.data
                        # Send this to your speakers/audio buffer
                        print(f"Received {len(audio_data)} bytes of audio.")
                
                if message.server_content.turn_complete:
                    print("Gemini finished speaking.")

        # Task 2: Send your microphone audio (16kHz PCM16)
        async def send_loop():
            # In a real app, you would stream raw bytes from your mic here
            # session.send(input_audio_bytes, end_of_turn=False)
            pass

        await asyncio.gather(receive_loop(), send_loop())

asyncio.run(run_gemini_live())
Key Differences for Implementation:
Gemini 3 Pro: Best for complex logic + TTS. Use it when you need the model to "think" before generating high-quality speech.
Gemini 3 Flash: Best for bulk transcription. It is optimized for cost and processing hours of audio files efficiently.
Gemini Live (2.5 Flash Native): This is only for real-time conversation. It does not support file uploads; it is designed for a continuous stream of raw audio bytes over WebSockets.
Sources
help
google.com
youtube.com
blog.google
google.dev
google.dev
ai-sdk.dev
googleblog.com
googleblog.com
Google Search Suggestions
Display of Search Suggestions is required when using Grounding with Google Search. Learn more

Google Gemini 3 Pro Gemini 3 Flash documentation 2025
how to use Gemini 3 for speech to text and text to speech API
Gemini 2.5 Flash Native Audio real-time voice API code sample
Gemini 3 Pro TTS Gemini 3 Flash API implementation code
