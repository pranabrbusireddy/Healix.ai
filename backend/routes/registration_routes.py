"""
Registration Routes
Handles self-service clinic registration for the SaaS platform.
Creates organization + default location + default voice config.
"""

import re
import logging
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr

from services.supabase_service import get_supabase_service
from services.voice_config_service import get_voice_config_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/register", tags=["registration"])


class RegisterRequest(BaseModel):
    clinicName: str
    businessEmail: str
    ownerName: str
    city: str = ""
    state: str = ""
    numLocations: int = 1


def _slugify(text: str) -> str:
    """Convert a name to a URL-safe slug."""
    slug = text.lower().strip()
    slug = re.sub(r'[^a-z0-9\s-]', '', slug)
    slug = re.sub(r'[\s-]+', '-', slug)
    return slug[:100]


@router.post("")
async def register_clinic(body: RegisterRequest):
    """
    Register a new clinic organization.

    Creates:
    1. Organization row
    2. Default clinic location (named "Main Office")
    3. Default voice config with multilingual template

    The frontend handles Supabase Auth user creation separately.
    This endpoint creates the org infrastructure that the user is linked to.
    """
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    slug = _slugify(body.clinicName)
    if not slug:
        raise HTTPException(status_code=400, detail="Invalid clinic name")

    try:
        # 1. Create organization
        org = await db.create_organization(
            name=body.clinicName,
            slug=slug,
            business_email=body.businessEmail,
            city=body.city,
            state=body.state,
            num_locations=body.numLocations,
        )
        org_id = org["id"]
        logger.info(f"Created org: {body.clinicName} ({org_id})")

        # 2. Create default location
        location = await db.create_clinic_location(
            org_id=org_id,
            name="Main Office",
            slug="main-office",
            notification_email=body.businessEmail,
        )
        location_id = location["id"]
        logger.info(f"Created default location for org {org_id}: {location_id}")

        # 3. Create default voice config
        voice_service = get_voice_config_service()
        voice_service.save_voice_config(
            location_id=location_id,
            org_id=org_id,
            config={
                'systemInstruction': '',  # Will use template fallback
                'voiceName': 'Kore',
                'supportedLanguages': ['en', 'hi'],
            },
        )

        # 4. Ensure org status is pending_setup
        db.client.table("organizations").update({
            "status": "pending_setup",
        }).eq("id", org_id).execute()

        # 5. Log onboarding event
        db.client.table("onboarding_events").insert({
            "org_id": org_id,
            "location_id": location_id,
            "event_type": "registered",
            "details": {
                "clinicName": body.clinicName,
                "businessEmail": body.businessEmail,
                "city": body.city,
                "state": body.state,
                "numLocations": body.numLocations,
            },
        }).execute()

        logger.info(f"Registration complete for {body.clinicName} — status: pending_setup")

        return {
            "success": True,
            "orgId": org_id,
            "orgSlug": slug,
            "locationId": location_id,
            "status": "pending_setup",
        }

    except Exception as e:
        logger.error(f"Registration failed: {e}", exc_info=True)
        # Check for duplicate slug
        if "duplicate" in str(e).lower() or "unique" in str(e).lower():
            raise HTTPException(
                status_code=409,
                detail="A clinic with this name already exists. Please choose a different name.",
            )
        raise HTTPException(status_code=500, detail="Registration failed. Please try again.")
