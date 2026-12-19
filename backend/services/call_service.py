"""
What happens after Maya finishes a call: save the patient's details, email the
clinic, save the call log, and score the call.

Nothing here depends on a phone provider. A provider's route streams audio
through GeminiLiveBridge, closes it, then calls finish_call().
"""

import asyncio
import logging
import os
from datetime import datetime, timezone
from typing import Optional

from config.clinic_config import LocationConfig
from services.email_service import get_email_service
from services.gemini_live_bridge import GeminiLiveBridge, score_call_quality
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)


async def finish_call(
    location: LocationConfig,
    bridge: GeminiLiveBridge,
    call_id: str,
    from_number: str = "",
    duration_seconds: float = 0,
    recording_url: Optional[str] = None,
    assistant_title: Optional[str] = None,
) -> None:
    """Save and report a finished call. A failure in one step never stops the others."""
    db = get_supabase_service()
    if not db or not db.client:
        logger.error(f"[{location.location_id}] Database unavailable, call {call_id} not saved")
        return

    patient_data = {}
    language = "en"
    if bridge.transcript:
        try:
            patient_data = await bridge.extract_patient_data() or {}
            language = patient_data.get("preferredLanguage") or "en"
        except Exception as e:
            logger.error(f"[{location.location_id}] Could not read patient details: {e}")

    if patient_data:
        try:
            inquiry = await db.save_patient_inquiry(
                org_id=location.org_id,
                location_id=location.location_id,
                patient_data=patient_data,
                call_sid=call_id,
                call_source="phone",
                transcript=bridge.transcript,
                preferred_language=language,
                recording_url=recording_url,
            )
            await _email_clinic(db, location, inquiry, patient_data, language,
                                duration_seconds, assistant_title)
        except Exception as e:
            logger.error(f"[{location.location_id}] Could not save inquiry: {e}")

    try:
        call_log = await db.save_call_log(
            org_id=location.org_id,
            location_id=location.location_id,
            call_sid=call_id,
            from_number=from_number,
            to_number=location.maya_number or "",
            duration_seconds=duration_seconds,
            transcript=bridge.transcript,
            patient_data_collected=bool(patient_data),
            preferred_language=language,
            recording_url=recording_url,
        )
        if bridge.transcript and call_log.get("id"):
            score = await score_call_quality(list(bridge.transcript), os.getenv("GEMINI_API_KEY", ""))
            if score:
                await db.update_call_quality_score(call_log["id"], score)
    except Exception as e:
        logger.error(f"[{location.location_id}] Could not save call log: {e}")


async def _email_clinic(db, location, inquiry, patient_data, language, duration, assistant_title) -> None:
    if not location.notification_email:
        logger.warning(f"[{location.location_id}] No notification email set")
        return
    result = await asyncio.to_thread(
        get_email_service().send_patient_inquiry_notification,
        clinic_name=location.display_name,
        clinic_email=location.notification_email,
        patient_data=patient_data,
        call_metadata={
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "duration": int(duration),
            "callSource": "phone",
            "preferredLanguage": language,
        },
        assistant_title=assistant_title,
    )
    if result.get("success") and inquiry.get("id"):
        await db.mark_email_sent(inquiry["id"])
        await db.log_email_sent(
            org_id=location.org_id,
            location_id=location.location_id,
            inquiry_id=inquiry["id"],
            recipient_email=location.notification_email,
            message_id=result.get("message_id"),
        )
