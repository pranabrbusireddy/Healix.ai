"""
Twilio Routes – Multi-Tenant SaaS
Handles incoming calls, bidirectional voice streaming via Gemini Live,
status callbacks, SMS webhooks, and email notifications.

Path params use location_id (UUID) from the clinic_locations table.
"""

import os
import json
import asyncio
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, Request, HTTPException
from fastapi.responses import PlainTextResponse, StreamingResponse
from twilio.request_validator import RequestValidator

from middleware.auth import require_authenticated
from services.twilio_service import get_twilio_service
from services.email_service import get_email_service
from services.voice_config_service import get_voice_config_service
from services.gemini_live_bridge import GeminiLiveBridge, score_call_quality
from services.supabase_service import get_supabase_service
from config.clinic_config import get_location, get_location_by_agent_key, get_location_by_twilio_number

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/twilio", tags=["twilio"])

# ---------------------------------------------------------------------------
# Twilio Signature Validation
# ---------------------------------------------------------------------------

def _validate_twilio_signature(request: Request, form_params: dict) -> bool:
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    if not auth_token:
        logger.error("TWILIO_AUTH_TOKEN not set — rejecting request")
        return False

    enforce = os.getenv("TWILIO_VALIDATE_SIGNATURES", "true").lower() == "true"
    if not enforce:
        logger.debug("Signature validation disabled (TWILIO_VALIDATE_SIGNATURES != true)")
        return True

    signature = request.headers.get("X-Twilio-Signature", "")
    if not signature:
        logger.warning("Missing X-Twilio-Signature header")
        return False

    public_url = os.getenv("PUBLIC_URL", "").rstrip("/")
    if public_url:
        url = f"{public_url}{request.url.path}"
    else:
        url = str(request.url)

    validator = RequestValidator(auth_token)
    is_valid = validator.validate(url, form_params, signature)
    if not is_valid:
        logger.warning(f"Signature mismatch for {request.url.path}")
    return is_valid


def _twiml_error(message: str = "Sorry, we encountered an error. Please try again later.") -> PlainTextResponse:
    return PlainTextResponse(
        content=f'<Response><Say>{message}</Say></Response>',
        media_type="text/xml",
    )


# ---------------------------------------------------------------------------
# POST /api/twilio/voice/{location_id}  — Incoming call webhook (ring delay)
# ---------------------------------------------------------------------------

@router.post("/voice/{location_id}")
async def handle_incoming_call(location_id: str, request: Request):
    """
    Twilio voice webhook.  Returns TwiML that:
      1. Pauses for the location's configured ring delay
      2. Connects a bidirectional Media Stream to our WebSocket
    """
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            logger.error(f"Invalid Twilio signature for /voice/{location_id}")
            raise HTTPException(status_code=403, detail="Invalid signature")

        location = get_location(location_id)
        if not location:
            logger.error(f"Unknown location_id: {location_id}")
            return _twiml_error("Sorry, this service is temporarily unavailable.")

        call_sid = form_params.get("CallSid", "unknown")
        from_number = form_params.get("From", "unknown")
        masked_number = from_number[:4] + "***" + from_number[-4:] if len(from_number) > 8 else "***"
        logger.info(f"Incoming call {call_sid} from {masked_number} → {location.display_name}")

        public_url = os.getenv("PUBLIC_URL", "").rstrip("/")
        if public_url:
            ws_base = public_url.replace("https://", "wss://").replace("http://", "ws://")
        else:
            ws_base = f"wss://{request.base_url.netloc}"

        websocket_url = f"{ws_base}/api/twilio/voice-stream/{location_id}"

        twilio_service = get_twilio_service()
        twiml = twilio_service.generate_twiml_with_delay(
            clinic_id=location_id,
            websocket_url=websocket_url,
            delay_seconds=location.ring_delay_seconds,
        )

        logger.info(f"Returning TwiML for {location.display_name} (stream → {websocket_url})")
        return PlainTextResponse(content=twiml, media_type="text/xml")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in /voice/{location_id}: {e}", exc_info=True)
        return _twiml_error()


# ---------------------------------------------------------------------------
# POST /api/twilio/voice-direct/{location_id}  — Direct call (no delay)
# ---------------------------------------------------------------------------

@router.post("/voice-direct/{location_id}")
async def handle_direct_call(location_id: str, request: Request):
    """Direct voice agent webhook — no ring delay.  Useful for testing."""
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            raise HTTPException(status_code=403, detail="Invalid signature")

        location = get_location(location_id)
        if not location:
            return _twiml_error("Sorry, this service is temporarily unavailable.")

        call_sid = form_params.get("CallSid", "unknown")
        logger.info(f"Direct call {call_sid} → {location.display_name}")

        public_url = os.getenv("PUBLIC_URL", "").rstrip("/")
        if public_url:
            ws_base = public_url.replace("https://", "wss://").replace("http://", "ws://")
        else:
            ws_base = f"wss://{request.base_url.netloc}"

        websocket_url = f"{ws_base}/api/twilio/voice-stream/{location_id}"

        twilio_service = get_twilio_service()
        twiml = twilio_service.generate_immediate_connect_twiml(
            clinic_id=location_id,
            websocket_url=websocket_url,
        )
        return PlainTextResponse(content=twiml, media_type="text/xml")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in /voice-direct/{location_id}: {e}", exc_info=True)
        return _twiml_error()


# ---------------------------------------------------------------------------
# POST /api/twilio/voice/k/{agent_key}  — Incoming call via agent key
# ---------------------------------------------------------------------------

@router.post("/voice/k/{agent_key}")
async def handle_incoming_call_by_key(agent_key: str, request: Request):
    """
    Twilio voice webhook using agent_key for secure routing.
    Resolves agent_key → location_id, then delegates to the standard handler.
    """
    location = get_location_by_agent_key(agent_key)
    if not location:
        logger.error(f"Unknown agent_key: {agent_key}")
        return _twiml_error("Sorry, this service is temporarily unavailable.")

    # Delegate to the location_id handler by rewriting the path
    return await handle_incoming_call(location.location_id, request)


# ---------------------------------------------------------------------------
# WebSocket /api/twilio/voice-stream/k/{agent_key}  — Audio via agent key
# ---------------------------------------------------------------------------

@router.websocket("/voice-stream/k/{agent_key}")
async def voice_stream_by_key(websocket: WebSocket, agent_key: str):
    """
    WebSocket endpoint using agent_key for secure routing.
    Resolves agent_key → location_id, then delegates to the standard handler.
    """
    location = get_location_by_agent_key(agent_key)
    if not location:
        await websocket.accept()
        await websocket.close(code=1008, reason="Unknown agent key")
        return

    return await voice_stream_handler(websocket, location.location_id)


# ---------------------------------------------------------------------------
# WebSocket /api/twilio/voice-stream/{location_id}  — Bidirectional audio
# ---------------------------------------------------------------------------

@router.websocket("/voice-stream/{location_id}")
async def voice_stream_handler(websocket: WebSocket, location_id: str):
    """
    WebSocket endpoint for Twilio Media Streams.
    Bridges Twilio <-> Gemini Live API for real-time voice interaction.
    """
    await websocket.accept()
    logger.info(f"[{location_id}] WebSocket accepted")

    location = get_location(location_id)
    if not location:
        logger.error(f"[{location_id}] Unknown location — closing WebSocket")
        await websocket.close(code=1008, reason="Unknown location")
        return

    # Session metadata
    stream_sid: str | None = None
    call_sid: str | None = None
    from_number: str | None = None
    call_start = datetime.now(timezone.utc)
    bridge: GeminiLiveBridge | None = None

    # Services
    try:
        db = get_supabase_service()
    except Exception as e:
        logger.error(f"[{location_id}] Supabase init failed: {e}")
        db = None
    email_service = get_email_service()

    early_audio_buffer: list[str] = []

    async def send_audio_to_twilio(mulaw_base64: str) -> None:
        nonlocal stream_sid
        if not stream_sid:
            early_audio_buffer.append(mulaw_base64)
            return
        try:
            await websocket.send_json({
                "event": "media",
                "streamSid": stream_sid,
                "media": {"payload": mulaw_base64},
            })
        except Exception as e:
            logger.error(f"[{location_id}] Error sending audio to Twilio: {e}")

    try:
        # Load voice config
        voice_config_service = get_voice_config_service()
        voice_config = voice_config_service.get_voice_config(
            location_id=location_id,
            clinic_name=location.org_name,
            location_name=location.name,
            org_id=location.org_id,
        )

        # Create and connect the Gemini bridge
        bridge = GeminiLiveBridge(
            clinic_id=location_id,
            system_instruction=voice_config["systemInstruction"],
            voice_name=voice_config.get("voiceName", "Kore"),
            extraction_prompt_template=voice_config.get("extractionPromptTemplate"),
        )
        await bridge.connect()
        await bridge.start_receiving(send_audio_to_twilio)

        # ---- Main loop: read Twilio WebSocket events ----
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            event = data.get("event")

            if event == "connected":
                logger.info(f"[{location_id}] Twilio stream connected")

            elif event == "start":
                start_meta = data.get("start", {})
                stream_sid = data.get("streamSid")
                call_sid = start_meta.get("callSid")
                from_number = start_meta.get("customParameters", {}).get("from", "")
                logger.info(
                    f"[{location_id}] Stream started — "
                    f"streamSid={stream_sid} callSid={call_sid}"
                )

                # Start call recording (run in thread to avoid blocking event loop)
                if call_sid:
                    try:
                        twilio_svc = get_twilio_service()
                        rec_result = await asyncio.to_thread(twilio_svc.start_call_recording, call_sid)
                        if rec_result.get("success"):
                            logger.info(f"[{location_id}] Recording started: {rec_result.get('recording_sid')}")
                        else:
                            logger.warning(f"[{location_id}] Recording failed: {rec_result.get('error')}")
                    except Exception as rec_err:
                        logger.warning(f"[{location_id}] Could not start recording: {rec_err}")
                if early_audio_buffer:
                    logger.info(f"[{location_id}] Flushing {len(early_audio_buffer)} buffered audio packets")
                    for buffered in early_audio_buffer:
                        try:
                            await websocket.send_json({
                                "event": "media",
                                "streamSid": stream_sid,
                                "media": {"payload": buffered},
                            })
                        except Exception as e:
                            logger.error(f"[{location_id}] Error flushing buffered audio: {e}")
                            break
                    early_audio_buffer.clear()

            elif event == "media":
                payload = data.get("media", {}).get("payload")
                if payload:
                    await bridge.send_audio(payload)

            elif event == "stop":
                logger.info(f"[{location_id}] Stream stopped")
                break

    except WebSocketDisconnect:
        logger.info(f"[{location_id}] WebSocket disconnected")

    except Exception as e:
        logger.error(f"[{location_id}] Voice stream error: {e}", exc_info=True)

    finally:
        call_duration = (datetime.now(timezone.utc) - call_start).total_seconds()

        if bridge:
            await bridge.close()

            # --- Post-call: fetch recording URL with retry ---
            recording_url = None
            if call_sid:
                twilio_svc = get_twilio_service()
                for attempt in range(3):
                    wait_time = 1 * (2 ** attempt)  # 1s, 2s, 4s
                    await asyncio.sleep(wait_time)
                    try:
                        rec_info = await asyncio.to_thread(twilio_svc.get_call_recording_url, call_sid)
                        if rec_info.get("success"):
                            recording_url = rec_info["recording_url"]
                            logger.info(f"[{location_id}] Recording URL (attempt {attempt+1}): {recording_url}")
                            break
                        else:
                            logger.info(f"[{location_id}] No recording yet (attempt {attempt+1}): {rec_info.get('error')}")
                    except Exception as rec_err:
                        logger.warning(f"[{location_id}] Recording fetch error (attempt {attempt+1}): {rec_err}")

            # --- Post-call: extract patient data from transcript ---
            if bridge.transcript:
                logger.info(
                    f"[{location_id}] Extracting patient data from transcript "
                    f"({len(bridge.transcript)} entries)"
                )
                try:
                    patient_data = await bridge.extract_patient_data()
                    preferred_language = patient_data.pop("preferredLanguage", "en") if patient_data else "en"

                    if patient_data:
                        logger.info(
                            f"[{location_id}] Extracted patient data: "
                            f"{list(k for k, v in patient_data.items() if v)}"
                        )

                        # Save to database
                        inquiry = {}
                        inquiry_saved = False
                        if db and db.client:
                            try:
                                inquiry = await db.save_patient_inquiry(
                                    org_id=location.org_id,
                                    location_id=location_id,
                                    patient_data=patient_data,
                                    call_sid=call_sid,
                                    call_source="twilio_voice",
                                    transcript=bridge.transcript,
                                    preferred_language=preferred_language,
                                    recording_url=recording_url,
                                )
                                inquiry_saved = True
                                logger.info(
                                    f"[{location_id}] Inquiry saved: {inquiry.get('id', 'N/A')}"
                                )
                            except Exception as e:
                                logger.error(f"[{location_id}] Failed to save inquiry: {e}")
                        else:
                            logger.warning(
                                f"[{location_id}] DB unavailable — patient data not persisted"
                            )

                        # Send email notification only if inquiry was saved
                        if location.notification_email and inquiry_saved:
                            try:
                                email_result = email_service.send_patient_inquiry_notification(
                                    clinic_name=location.display_name,
                                    clinic_email=location.notification_email,
                                    patient_data=patient_data,
                                    call_metadata={
                                        "timestamp": datetime.now(timezone.utc).isoformat(),
                                        "duration": call_duration,
                                        "callSource": "twilio_voice",
                                        "callSid": call_sid,
                                        "preferredLanguage": preferred_language,
                                    },
                                    assistant_title=voice_config.get("emailAssistantTitle"),
                                )
                                if email_result.get("success"):
                                    logger.info(
                                        f"[{location_id}] Email sent to {location.notification_email}"
                                    )
                                    if inquiry.get("id"):
                                        await db.mark_email_sent(inquiry["id"])
                                        await db.log_email_sent(
                                            org_id=location.org_id,
                                            location_id=location_id,
                                            inquiry_id=inquiry["id"],
                                            recipient_email=location.notification_email,
                                            message_id=email_result.get("message_id"),
                                        )
                                else:
                                    logger.error(
                                        f"[{location_id}] Email failed: {email_result.get('error')}"
                                    )
                            except Exception as e:
                                logger.error(f"[{location_id}] Email error: {e}", exc_info=True)
                        elif not location.notification_email:
                            logger.warning(f"[{location_id}] No notification email configured")
                    else:
                        logger.info(f"[{location_id}] No patient data found in transcript")
                except Exception as e:
                    logger.error(
                        f"[{location_id}] Post-call extraction failed: {e}", exc_info=True
                    )
            else:
                logger.info(f"[{location_id}] No transcript to extract from")

            # Save call log (quality_score filled asynchronously)
            call_log_row = None
            if call_sid and db and db.client:
                try:
                    call_log_row = await db.save_call_log(
                        org_id=location.org_id,
                        location_id=location_id,
                        call_sid=call_sid,
                        from_number=from_number or "",
                        to_number=location.twilio_number or "",
                        duration_seconds=call_duration,
                        status="completed",
                        transcript=bridge.transcript,
                        patient_data_collected=bridge.has_patient_data,
                        preferred_language=patient_data.get("preferredLanguage", "en") if bridge.has_patient_data else "en",
                        recording_url=recording_url,
                    )
                except Exception as e:
                    logger.error(f"[{location_id}] Failed to save call log: {e}")

            # Background task: score call quality and update the saved row
            if bridge.transcript and call_log_row and db and db.client:
                call_log_id = call_log_row.get("id")
                transcript_copy = list(bridge.transcript)

                async def _background_quality_score():
                    try:
                        score = await score_call_quality(
                            transcript_copy,
                            os.getenv("GEMINI_API_KEY", ""),
                        )
                        if score and call_log_id:
                            await db.update_call_quality_score(call_log_id, score)
                            logger.info(f"[{location_id}] Quality score saved for call log {call_log_id}")
                    except Exception as qs_err:
                        logger.warning(f"[{location_id}] Background quality scoring failed: {qs_err}")

                _qs_task = asyncio.create_task(_background_quality_score())
                _qs_task.add_done_callback(lambda t: t.exception()
                    if not t.cancelled() and t.exception() else None)

        try:
            await websocket.close()
        except Exception:
            pass

        logger.info(
            f"[{location_id}] Call finished — duration={call_duration:.0f}s "
            f"patient_data={'yes' if bridge and bridge.has_patient_data else 'no'}"
        )


# ---------------------------------------------------------------------------
# POST /api/twilio/status-callback  — Call status updates
# ---------------------------------------------------------------------------

@router.post("/status-callback")
async def call_status_callback(request: Request):
    """Receive call status updates (completed, failed, busy, no-answer)."""
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            raise HTTPException(status_code=403, detail="Invalid signature")

        call_sid = form_params.get("CallSid", "")
        call_status = form_params.get("CallStatus", "")
        call_duration = int(form_params.get("CallDuration", "0"))

        # Capture recording URL if Twilio sends it
        recording_url = form_params.get("RecordingUrl", "")
        if recording_url:
            recording_url = f"https:{recording_url}.mp3" if recording_url.startswith("//") else recording_url

        logger.info(f"Status callback: {call_sid} -> {call_status} ({call_duration}s) recording={'yes' if recording_url else 'no'}")

        try:
            db = get_supabase_service()
            if db and db.client:
                await db.update_call_status(call_sid, call_status, call_duration, recording_url=recording_url or None)
        except Exception as db_err:
            logger.warning(f"Could not update call status in DB: {db_err}")

        return {"status": "ok"}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Status callback error: {e}", exc_info=True)
        return {"status": "ok"}


# ---------------------------------------------------------------------------
# POST /api/twilio/sms-webhook  — Incoming SMS
# ---------------------------------------------------------------------------

@router.post("/sms-webhook")
async def handle_incoming_sms(request: Request):
    """Auto-reply to incoming SMS messages."""
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            raise HTTPException(status_code=403, detail="Invalid signature")

        from_number = form_params.get("From", "")
        body = form_params.get("Body", "")
        to_number = form_params.get("To", "")

        masked_sms = from_number[:4] + "***" + from_number[-4:] if len(from_number) > 8 else "***"
        logger.info(f"Incoming SMS from {masked_sms} (body length: {len(body)})")

        location = get_location_by_twilio_number(to_number)
        if location:
            reply = (
                f"Thank you for contacting {location.org_name}! "
                "We'll get back to you shortly. "
                "For urgent matters, please call us directly."
            )
        else:
            reply = "Thank you for your message!"

        twiml = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            f"<Response><Message>{reply}</Message></Response>"
        )
        return PlainTextResponse(content=twiml, media_type="text/xml")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"SMS webhook error: {e}", exc_info=True)
        return PlainTextResponse(content="<Response></Response>", media_type="text/xml")


# ---------------------------------------------------------------------------
# GET /api/twilio/recording/{call_sid}  — Proxy Twilio recording audio
# ---------------------------------------------------------------------------

@router.get("/recording/{call_sid}")
async def get_recording(call_sid: str, user: dict = Depends(require_authenticated)):
    """
    Proxy endpoint for Twilio call recordings.
    Twilio recordings require HTTP Basic auth — this endpoint handles
    authentication and streams the MP3 to the browser.
    Requires authentication; non-admin users can only access their own org's recordings.
    """
    import re
    import httpx

    # Validate call_sid format (Twilio SIDs are CA + 32 hex chars)
    if not re.match(r'^CA[a-f0-9]{32}$', call_sid):
        raise HTTPException(status_code=400, detail="Invalid call SID format")

    # First try to get recording URL from DB
    recording_url = None
    try:
        db = get_supabase_service()
        if db and db.client:
            result = db.client.table("call_logs").select("recording_url, org_id").eq("call_sid", call_sid).execute()
            if result.data and result.data[0]:
                # Verify org access for non-admin users
                call_org_id = result.data[0].get("org_id")
                if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(call_org_id):
                    raise HTTPException(status_code=403, detail="Access denied to this recording")
                recording_url = result.data[0].get("recording_url")
    except HTTPException:
        raise
    except Exception as e:
        logger.warning(f"Could not look up recording from DB: {e}")

    # Fallback: fetch from Twilio API
    if not recording_url:
        twilio_svc = get_twilio_service()
        rec_info = await asyncio.to_thread(twilio_svc.get_call_recording_url, call_sid)
        if not rec_info.get("success"):
            raise HTTPException(status_code=404, detail="No recording found for this call")
        recording_url = rec_info["recording_url"]

    # Validate recording URL points to Twilio (prevent SSRF)
    from urllib.parse import urlparse
    parsed = urlparse(recording_url)
    if not parsed.hostname or not parsed.hostname.endswith(".twilio.com"):
        logger.warning(f"Blocked non-Twilio recording URL: {parsed.hostname}")
        raise HTTPException(status_code=400, detail="Invalid recording URL")

    # Fetch the recording from Twilio with auth
    account_sid = os.getenv("TWILIO_ACCOUNT_SID", "")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "")

    async with httpx.AsyncClient() as client:
        response = await client.get(
            recording_url,
            auth=(account_sid, auth_token),
            follow_redirects=False,
        )

        if response.status_code != 200:
            raise HTTPException(status_code=502, detail="Failed to fetch recording from Twilio")

        return StreamingResponse(
            iter([response.content]),
            media_type="audio/mpeg",
            headers={
                "Content-Disposition": f'attachment; filename="recording_{call_sid}.mp3"',
                "Content-Length": str(len(response.content)),
            },
        )


# ---------------------------------------------------------------------------
# GET /api/twilio/health  — Quick health check for Twilio integration
# ---------------------------------------------------------------------------

@router.get("/health")
async def twilio_health():
    """Return simple Twilio integration health status."""
    return {
        "twilio_configured": bool(os.getenv("TWILIO_ACCOUNT_SID")),
        "sendgrid_configured": bool(os.getenv("SENDGRID_API_KEY")),
    }
