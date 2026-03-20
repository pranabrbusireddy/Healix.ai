"""
Onboarding Routes
Handles clinic onboarding completion — saves voice config,
activates the organization, and logs the onboarding event.
"""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional

from middleware.auth import require_authenticated
from services.supabase_service import get_supabase_service
from services.voice_config_service import get_voice_config_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/onboarding", tags=["onboarding"])


class VoiceConfigPayload(BaseModel):
    systemInstruction: str
    voiceName: str = "Kore"
    supportedLanguages: List[str] = ["en"]


class OnboardingCompleteRequest(BaseModel):
    voiceConfig: VoiceConfigPayload
    orgId: str
    locationId: str


@router.post("/complete")
async def complete_onboarding(
    body: OnboardingCompleteRequest,
    user: dict = Depends(require_authenticated),
):
    """
    Complete clinic onboarding:
    1. Validate voice config
    2. Save voice config to voice_flow_configs
    3. Update org status to 'active'
    4. Log onboarding_completed event
    """
    # --- Org access check ---
    if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(body.orgId):
        raise HTTPException(status_code=403, detail="Access denied")

    # --- Validation ---
    instruction = body.voiceConfig.systemInstruction.strip()
    if len(instruction) < 100:
        raise HTTPException(
            status_code=400,
            detail="System instruction must be at least 100 characters",
        )

    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=500, detail="Database service unavailable")

    try:
        # 1. Save voice config
        voice_svc = get_voice_config_service()
        saved = voice_svc.save_voice_config(
            location_id=body.locationId,
            org_id=body.orgId,
            config={
                "systemInstruction": instruction,
                "voiceName": body.voiceConfig.voiceName,
                "supportedLanguages": body.voiceConfig.supportedLanguages,
            },
        )
        if not saved:
            raise HTTPException(status_code=500, detail="Failed to save voice configuration")

        # 2. Activate organization
        db.client.table("organizations").update({
            "status": "active",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", body.orgId).execute()

        # 3. Log onboarding event
        db.client.table("onboarding_events").insert({
            "org_id": body.orgId,
            "location_id": body.locationId,
            "event_type": "onboarding_completed",
            "performed_by": user.get("auth_id"),
            "details": {
                "voiceName": body.voiceConfig.voiceName,
                "languageCount": len(body.voiceConfig.supportedLanguages),
            },
        }).execute()

        logger.info(f"Onboarding completed for org {body.orgId}, location {body.locationId}")
        return {"success": True, "message": "Clinic activated successfully"}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Onboarding completion failed for org {body.orgId}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
