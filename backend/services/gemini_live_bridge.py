"""
Gemini Live API Bridge for Phone Calls
Handles bidirectional audio streaming between a phone call and Google Gemini Live API.

Audio Flow:
  Phone (μ-law 8kHz mono) → decode → upsample → PCM 16kHz → Gemini
  Gemini (PCM 24kHz) → downsample → encode → μ-law 8kHz → Phone
"""

import os
import re
import asyncio
import base64
import json
import logging
import audioop
from datetime import datetime
from typing import Dict, Optional, Callable, Any

from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

# Gemini Live model — must support bidiGenerateContent
GEMINI_LIVE_MODEL = "gemini-2.5-flash-native-audio-preview-12-2025"
# Text model for post-call extraction (supports function calling)
GEMINI_TEXT_MODEL = "gemini-2.5-flash"


class AudioConverter:
    """Converts audio between phone μ-law 8kHz and Gemini PCM formats."""

    @staticmethod
    def mulaw_to_pcm16k(mulaw_bytes: bytes) -> bytes:
        """Convert μ-law 8kHz mono to PCM 16-bit signed LE 16kHz mono."""
        pcm_8k = audioop.ulaw2lin(mulaw_bytes, 2)
        pcm_16k, _ = audioop.ratecv(pcm_8k, 2, 1, 8000, 16000, None)
        return pcm_16k

    @staticmethod
    def pcm24k_to_mulaw8k(pcm_bytes: bytes) -> bytes:
        """Convert PCM 16-bit 24kHz mono to μ-law 8kHz mono."""
        pcm_8k, _ = audioop.ratecv(pcm_bytes, 2, 1, 24000, 8000, None)
        return audioop.lin2ulaw(pcm_8k, 2)

    @staticmethod
    def pcm16k_to_mulaw8k(pcm_bytes: bytes) -> bytes:
        """Convert PCM 16-bit 16kHz mono to μ-law 8kHz mono."""
        pcm_8k, _ = audioop.ratecv(pcm_bytes, 2, 1, 16000, 8000, None)
        return audioop.lin2ulaw(pcm_8k, 2)


DEFAULT_EXTRACTION_PROMPT = """Extract patient information from this clinic call transcript.
The conversation may be in any language (English, Hindi, Tamil, Telugu, Malayalam,
Urdu, Kannada, Bengali, Marathi, Gujarati, Punjabi, or a mix).

Return a JSON object with these fields (use empty string "" if not mentioned):

{{
  "firstName": "",
  "lastName": "",
  "phoneNumber": "",
  "email": "",
  "insuranceProvider": "",
  "reasonForVisit": "",
  "preferredLanguage": ""
}}

RULES:
- Only include information the patient explicitly provided. Do not guess.
- Transliterate all names to Latin script regardless of the source language.
- For "preferredLanguage", use the ISO 639-1 code of the primary language the
  patient spoke (en, hi, ta, te, ml, ur, kn, bn, mr, gu, pa). Default to "en".
- For "reasonForVisit", translate to English if the patient stated it in another language.

TRANSCRIPT:
{transcript_text}

Respond with ONLY the JSON object, no markdown fences, no explanation."""


async def extract_patient_data_from_transcript(
    transcript: list[dict],
    api_key: str,
    extraction_prompt_template: str | None = None,
) -> Dict[str, Any]:
    """Use Gemini text model to extract structured patient data from transcript.

    The native-audio Live model doesn't support function calling, so we
    extract data post-call using the standard text model.

    Args:
        transcript: List of transcript entries with role and text.
        api_key: Gemini API key.
        extraction_prompt_template: Optional specialty-specific extraction prompt.
            The transcript is added after it.
    """
    if not transcript:
        return {}

    transcript_text = "\n".join(
        f"[{t.get('role', 'unknown')}] {t.get('text', '')}" for t in transcript
    )

    if extraction_prompt_template:
        # Specialty templates are plain text and don't include the transcript themselves
        prompt = f"{extraction_prompt_template}\n\nTRANSCRIPT:\n{transcript_text}"
    else:
        prompt = DEFAULT_EXTRACTION_PROMPT.format(transcript_text=transcript_text)

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=GEMINI_TEXT_MODEL,
            contents=prompt,
        )
        raw = response.text.strip()
        # Strip markdown fences if present
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        data = json.loads(raw)
        if not data.get("phoneNumber"):
            data["phoneNumber"] = data.get("phone") or ""
        # Only return if we have at least a name
        if data.get("firstName"):
            logger.info(f"Extracted patient data: {list(k for k,v in data.items() if v)}")
            return data
        return {}
    except Exception as e:
        logger.error(f"Failed to extract patient data from transcript: {e}")
        return {}


QUALITY_SCORING_PROMPT = """Analyze this clinic call transcript and score the call quality.

Return a JSON object with:
{{
  "data_completeness": <0-100>,
  "professionalism": <0-100>,
  "sentiment": "<positive|neutral|negative>",
  "summary": "<1-2 sentence summary>"
}}

SCORING CRITERIA:
- data_completeness: What percentage of required data fields were collected?
  Required: name, phone, email, insurance, reason for visit.
  100 = all 5, 80 = 4/5, 60 = 3/5, 40 = 2/5, 20 = 1/5, 0 = none.
- professionalism: Was the assistant warm, clear, and professional?
  100 = excellent, 70 = good, 40 = needs improvement, 0 = poor.
- sentiment: Overall caller sentiment at end of call.
  "positive" = satisfied, "neutral" = indifferent, "negative" = frustrated.
- summary: A 1-2 sentence summary of the call outcome.

TRANSCRIPT:
{transcript_text}

Respond with ONLY the JSON object, no markdown fences, no explanation."""


async def score_call_quality(
    transcript: list[dict],
    api_key: str,
) -> dict | None:
    """Score call quality using Gemini text model.

    Returns dict with data_completeness, professionalism, sentiment, summary
    or None if scoring fails.
    """
    if not transcript:
        return None

    transcript_text = "\n".join(
        f"[{t.get('role', 'unknown')}] {t.get('text', '')}" for t in transcript
    )

    prompt = QUALITY_SCORING_PROMPT.format(transcript_text=transcript_text)

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=GEMINI_TEXT_MODEL,
            contents=prompt,
        )
        raw = response.text.strip()
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        data = json.loads(raw)

        if "data_completeness" not in data or "professionalism" not in data:
            logger.warning("Quality score missing expected fields")
            return None

        data["data_completeness"] = max(0, min(100, int(data.get("data_completeness", 0))))
        data["professionalism"] = max(0, min(100, int(data.get("professionalism", 0))))

        if data.get("sentiment") not in ("positive", "neutral", "negative"):
            data["sentiment"] = "neutral"

        logger.info(
            f"Call quality score: completeness={data['data_completeness']}, "
            f"professionalism={data['professionalism']}, sentiment={data['sentiment']}"
        )
        return data
    except Exception as e:
        logger.error(f"Failed to score call quality: {e}")
        return None


class GeminiLiveBridge:
    """
    Bridges a phone call's audio with Gemini Live API.

    Lifecycle:
      1. connect()        — opens Gemini Live session + triggers greeting
      2. send_audio()     — called per audio chunk from the caller
      3. start_receiving()— spawns background task that reads Gemini responses
      4. close()          — tears down both sides
    """

    def __init__(
        self,
        clinic_id: str,
        system_instruction: str,
        voice_name: str = "Kore",
        on_patient_data: Optional[Callable] = None,
        extraction_prompt_template: Optional[str] = None,
    ):
        self.clinic_id = clinic_id
        self.system_instruction = system_instruction
        self.voice_name = voice_name
        self.on_patient_data = on_patient_data
        self.extraction_prompt_template = extraction_prompt_template

        self._api_key = os.getenv("GEMINI_API_KEY")
        if not self._api_key:
            raise RuntimeError("GEMINI_API_KEY not set in environment")
        self.client = genai.Client(api_key=self._api_key)

        self.session = None
        self._session_cm = None  # async context manager handle
        self.stream_sid: Optional[str] = None
        self.call_sid: Optional[str] = None
        self.transcript: list[dict] = []
        self.patient_data: Dict[str, Any] = {}
        self.converter = AudioConverter()
        self._running = False
        self._receive_task: Optional[asyncio.Task] = None
        # Gemini output sample rate (24 kHz for native audio models)
        self._output_sample_rate = 24000

    async def connect(self) -> None:
        """Open Gemini Live session (no tools — native audio doesn't support them)."""
        config = types.LiveConnectConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name=self.voice_name
                    )
                )
            ),
            system_instruction=types.Content(
                parts=[types.Part(text=self.system_instruction)]
            ),
        )

        # connect() returns an async context manager, not an awaitable.
        self._session_cm = self.client.aio.live.connect(
            model=GEMINI_LIVE_MODEL,
            config=config,
        )
        self.session = await self._session_cm.__aenter__()
        self._running = True
        logger.info(f"[{self.clinic_id}] Gemini Live session connected")

        # Trigger the initial greeting from the system instruction.
        await self.session.send(
            input="A patient has just called. Please greet them now.",
            end_of_turn=True,
        )
        logger.info(f"[{self.clinic_id}] Sent greeting trigger to Gemini")

    async def send_audio(self, mulaw_base64: str) -> None:
        """Accept a base64-encoded μ-law chunk from the caller and forward to Gemini."""
        if not self.session or not self._running:
            return

        try:
            mulaw_bytes = base64.b64decode(mulaw_base64)
            pcm_bytes = self.converter.mulaw_to_pcm16k(mulaw_bytes)

            await self.session.send(
                input=types.LiveClientRealtimeInput(
                    media_chunks=[
                        types.Blob(
                            data=pcm_bytes,
                            mime_type="audio/pcm;rate=16000",
                        )
                    ]
                ),
                end_of_turn=False,
            )
        except Exception as e:
            if self._running:
                logger.error(f"[{self.clinic_id}] Error sending audio to Gemini: {e}")
            # Session died — stop sending
            self._running = False

    async def start_receiving(self, send_to_caller: Callable) -> None:
        """Spawn a background task that reads Gemini responses."""
        self._receive_task = asyncio.create_task(
            self._receive_loop(send_to_caller)
        )

    async def _receive_loop(self, send_to_caller: Callable) -> None:
        """Main loop reading from Gemini and dispatching audio.

        receive() exits after each turn_complete, so we re-enter the
        iterator for every new turn until the session is closed.
        """
        logger.info(f"[{self.clinic_id}] Receive loop started")
        consecutive_errors = 0
        MAX_CONSECUTIVE_ERRORS = 5
        try:
            while self._running:
                try:
                    async for msg in self.session.receive():
                        consecutive_errors = 0  # Reset on successful message
                        if not self._running:
                            return

                        if msg.server_content:
                            await self._handle_server_content(
                                msg.server_content, send_to_caller
                            )

                except asyncio.CancelledError:
                    raise  # Let this propagate to outer handler
                except Exception as inner_err:
                    if not self._running:
                        return
                    consecutive_errors += 1
                    logger.warning(
                        f"[{self.clinic_id}] Receive error #{consecutive_errors}: {inner_err}"
                    )
                    if consecutive_errors >= MAX_CONSECUTIVE_ERRORS:
                        logger.error(
                            f"[{self.clinic_id}] Too many consecutive errors, stopping receive loop"
                        )
                        self._running = False
                        return
                    await asyncio.sleep(0.1)

        except asyncio.CancelledError:
            logger.info(f"[{self.clinic_id}] Receive loop cancelled")
        except Exception as e:
            if self._running:
                logger.error(f"[{self.clinic_id}] Receive loop error: {e}", exc_info=True)

    async def _handle_server_content(
        self,
        content: types.LiveServerContent,
        send_to_caller: Callable,
    ) -> None:
        """Process model turn parts (audio and/or text)."""
        if not content.model_turn:
            if content.turn_complete:
                logger.info(f"[{self.clinic_id}] Gemini turn complete")
            return

        for part in content.model_turn.parts:
            # Audio response → convert and send to the caller
            if part.inline_data and part.inline_data.data:
                try:
                    mulaw_bytes = self.converter.pcm24k_to_mulaw8k(
                        part.inline_data.data
                    )
                    mulaw_b64 = base64.b64encode(mulaw_bytes).decode("ascii")
                    await send_to_caller(mulaw_b64)
                except Exception as e:
                    logger.error(f"[{self.clinic_id}] Audio conversion error: {e}")

            # Text transcript
            if part.text:
                self.transcript.append(
                    {"role": "assistant", "text": part.text, "ts": datetime.utcnow().isoformat()}
                )
                logger.info(f"[{self.clinic_id}] Gemini text: {part.text[:120]}")

    async def extract_patient_data(self) -> Dict[str, Any]:
        """Extract structured patient data from the call transcript post-call."""
        if not self.transcript:
            return {}
        data = await extract_patient_data_from_transcript(
            self.transcript, self._api_key,
            extraction_prompt_template=self.extraction_prompt_template,
        )
        if data:
            self.patient_data = data
        return data

    async def close(self) -> None:
        """Tear down the Gemini session and cancel background tasks."""
        self._running = False
        if self._receive_task and not self._receive_task.done():
            self._receive_task.cancel()
            try:
                await self._receive_task
            except asyncio.CancelledError:
                pass
        if self._session_cm:
            try:
                await self._session_cm.__aexit__(None, None, None)
            except Exception:
                pass
            self._session_cm = None
            self.session = None
        logger.info(f"[{self.clinic_id}] Gemini Live session closed")

    @property
    def has_patient_data(self) -> bool:
        return bool(self.patient_data)
