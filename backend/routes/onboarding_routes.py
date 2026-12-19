"""
Onboarding Routes
Handles clinic onboarding completion — saves voice config,
activates the organization, and logs the onboarding event.
"""

import logging
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from typing import List, Literal, Optional

from middleware.auth import require_authenticated
from services.supabase_service import get_supabase_service
from services.voice_config_service import get_voice_config_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/onboarding", tags=["onboarding"])


SETUP_ROLES = {"org_owner", "clinic_admin", "platform_admin"}

Voice = Literal["Kore", "Aoede", "Charon", "Fenrir", "Puck"]
Language = Literal["en", "hi", "ta", "te", "ml", "ur", "kn", "bn", "mr", "gu", "pa"]
PhoneLine = Literal["jio", "airtel", "other_mobile", "landline"]


class VoiceConfigPayload(BaseModel):
    systemInstruction: str = Field(max_length=20000)
    voiceName: Voice = "Kore"
    supportedLanguages: List[Language] = Field(default=["en"], min_length=1)


def normalize_indian_phone(value: str) -> str:
    """Return +91XXXXXXXXXX for an Indian mobile or landline (with STD code)."""
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10 or digits[0] in "01":
        raise ValueError("Enter a 10-digit phone number. For a landline, include the STD code.")
    return f"+91{digits}"


class ClinicDetailsPayload(BaseModel):
    phone: str = Field(max_length=30)
    phoneLine: PhoneLine
    city: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    numLocations: int = Field(default=1, ge=1, le=100)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, value: str) -> str:
        return normalize_indian_phone(value)


class OnboardingCompleteRequest(BaseModel):
    voiceConfig: VoiceConfigPayload
    clinicDetails: ClinicDetailsPayload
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
    3. Save the clinic's phone and address, and set the org to 'active'
    4. Log onboarding_completed event
    """
    # --- Org access check ---
    if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(body.orgId):
        raise HTTPException(status_code=403, detail="Access denied")
    if user.get("role") not in SETUP_ROLES:
        raise HTTPException(status_code=403, detail="Only a clinic owner or admin can complete setup")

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
        # The location must belong to this org, or one clinic could overwrite another's script
        owned = (
            db.client.table("clinic_locations").select("id")
            .eq("id", body.locationId).eq("org_id", body.orgId).eq("is_active", True).execute()
        )
        if not owned.data:
            raise HTTPException(status_code=404, detail="Clinic location not found")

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

        # 2. Save clinic details and activate the organization
        details = body.clinicDetails
        await db.update_clinic_location(body.locationId, body.orgId, {"phone": details.phone})
        db.client.table("organizations").update({
            "city": details.city.strip(),
            "state": details.state.strip(),
            "num_locations": details.numLocations,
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
                "phoneLine": details.phoneLine,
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
        raise HTTPException(status_code=500, detail="Could not save your setup. Please try again.")
