"""
Registration Routes
Handles self-service clinic registration for the SaaS platform.
Creates auth user + organization + default location + default voice config + user profile.
All in one atomic backend call — no frontend Supabase auth needed.
"""

import asyncio
import os
import re
import logging
import traceback
import random
import secrets
from datetime import datetime, timezone, timedelta

import httpx
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from services.supabase_service import get_supabase_service
from services.voice_config_service import get_voice_config_service
from services.email_service import get_email_service

try:
    from backend.middleware.rate_limiter import limiter
except ImportError:
    from middleware.rate_limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/register", tags=["registration"])

ORG_OWNER_PERMISSIONS = {
    "canViewData": True,
    "canEditData": True,
    "canTestAgents": True,
    "canEditScripts": True,
    "canViewAnalytics": True,
    "canManageLocations": True,
}


class RegisterRequest(BaseModel):
    email: str
    password: str
    firstName: str
    lastName: str
    clinicName: str
    city: str = ""
    state: str = ""
    numLocations: int = 1
    specialty: str = "general_practice"


def _slugify(text: str) -> str:
    """Convert a name to a URL-safe slug."""
    slug = text.lower().strip()
    slug = re.sub(r'[^a-z0-9\s-]', '', slug)
    slug = re.sub(r'[\s-]+', '-', slug)
    return slug[:100]


@router.post("")
@limiter.limit("5/hour")
async def register_clinic(request: Request, body: RegisterRequest):
    """
    Register a new clinic — complete signup in one call.

    1. Create Supabase auth user (via admin API — already confirmed, no email sent)
    2. Create organization
    3. Create default clinic location
    4. Create default voice config
    5. Create user profile in users table
    6. Return success — frontend just needs to call signInWithPassword()
    """
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    supa_url = os.getenv("SUPABASE_URL", "")
    supa_service_key = os.getenv("SUPABASE_SERVICE_KEY", "")
    if not supa_url or not supa_service_key:
        raise HTTPException(status_code=503, detail="Server configuration error")

    body.email = body.email.strip().lower()
    body.clinicName = body.clinicName.strip()
    if not body.clinicName:
        raise HTTPException(status_code=400, detail="Clinic name is required")
    # Many clinics share a name, and names in Indian scripts have no a-z characters,
    # so a random ending keeps every slug unique and non-empty.
    slug = f"{_slugify(body.clinicName)[:90] or 'clinic'}-{secrets.token_hex(3)}"

    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    specialty = (
        db.client.table("specialty_configs").select("specialty_key")
        .eq("specialty_key", body.specialty).eq("is_active", True).execute()
    )
    if not specialty.data:
        raise HTTPException(status_code=400, detail="Please choose a specialty from the list")

    auth_user_id = None
    org_id = None

    try:
        # 1. Create auth user via Supabase Admin API
        #    This bypasses email confirmation, rate limits, and email sending entirely.
        async with httpx.AsyncClient() as client:
            auth_resp = await client.post(
                f"{supa_url}/auth/v1/admin/users",
                json={
                    "email": body.email,
                    "password": body.password,
                    "email_confirm": True,
                    "user_metadata": {
                        "first_name": body.firstName,
                        "last_name": body.lastName,
                    },
                },
                headers={
                    "apikey": supa_service_key,
                    "Authorization": f"Bearer {supa_service_key}",
                    "Content-Type": "application/json",
                },
                timeout=10.0,
            )

        if auth_resp.status_code == 422:
            error_body = auth_resp.json()
            msg = error_body.get("msg", "")
            if "already been registered" in msg.lower() or "already exists" in msg.lower():
                raise HTTPException(
                    status_code=409,
                    detail="An account with this email already exists. Please sign in instead.",
                )
            raise HTTPException(status_code=400, detail=msg or "Invalid signup data")

        if auth_resp.status_code != 200:
            logger.error(f"Auth user creation failed: {auth_resp.status_code} {auth_resp.text}")
            raise HTTPException(status_code=500, detail="Account creation failed. Please try again.")

        auth_data = auth_resp.json()
        auth_user_id = auth_data["id"]
        logger.info(f"Created auth user {body.email} ({auth_user_id})")

        # 2. Create organization
        org = await db.create_organization(
            name=body.clinicName,
            slug=slug,
            business_email=body.email,
            city=body.city,
            state=body.state,
            num_locations=body.numLocations,
        )
        org_id = org["id"]
        logger.info(f"Created org: {body.clinicName} ({org_id})")

        # 3. Create default location
        location = await db.create_clinic_location(
            org_id=org_id,
            name="Main Office",
            slug="main-office",
            notification_email=body.email,
        )
        location_id = location["id"]
        logger.info(f"Created default location for org {org_id}: {location_id}")

        # 4. Create default voice config
        voice_service = get_voice_config_service()
        voice_service.save_voice_config(
            location_id=location_id,
            org_id=org_id,
            config={
                'systemInstruction': '',
                'voiceName': 'Kore',
                'supportedLanguages': ['en', 'hi'],
            },
        )

        # 5. Set org status and specialty
        db.client.table("organizations").update({
            "status": "pending_setup",
            "specialty_key": body.specialty,
        }).eq("id", org_id).execute()

        # 6. Log onboarding event
        db.client.table("onboarding_events").insert({
            "org_id": org_id,
            "location_id": location_id,
            "event_type": "registered",
            "details": {
                "clinicName": body.clinicName,
                "email": body.email,
                "city": body.city,
                "state": body.state,
                "numLocations": body.numLocations,
                "specialty": body.specialty,
            },
        }).execute()

        # 7. Create user profile
        now = datetime.now(timezone.utc).isoformat()
        username = body.email.split("@")[0] if body.email else "user"
        user_row = {
            "auth_id": auth_user_id,
            "email": body.email,
            "username": username,
            "first_name": body.firstName,
            "last_name": body.lastName,
            "role": "org_owner",
            "org_id": org_id,
            "location_ids": [location_id],
            "permissions": ORG_OWNER_PERMISSIONS,
            "active": True,
            "email_verified": os.getenv("EMAIL_VERIFICATION_ENABLED", "false").lower() != "true",
            "created_at": now,
            "updated_at": now,
        }

        profile_result = db.client.table("users").insert(user_row).execute()
        if not profile_result.data:
            raise RuntimeError("User profile insert returned no data")

        # 8. Send a verification code, only when email verification is switched on
        if os.getenv("EMAIL_VERIFICATION_ENABLED", "false").lower() == "true":
            _secure_random = random.SystemRandom()
            otp_code = str(_secure_random.randint(100000, 999999))
            expires_at = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()

            db.client.table("email_verification_codes").insert({
                "email": body.email,
                "code": otp_code,
                "attempts": 0,
                "max_attempts": 5,
                "expires_at": expires_at,
            }).execute()

            send_result = await asyncio.to_thread(
                get_email_service().send_verification_email, body.email, otp_code
            )
            if not send_result.get("success"):
                # The account exists; the verification screen can send another code
                logger.error(f"Verification email failed for new org {org_id}")

        logger.info(f"Registration complete for {body.clinicName} — user: {body.email}")

        return {
            "success": True,
            "orgId": org_id,
            "orgSlug": slug,
            "locationId": location_id,
            "status": "pending_setup",
            "needsVerification": os.getenv("EMAIL_VERIFICATION_ENABLED", "false").lower() == "true",
            "email": body.email,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Registration failed: {e}", exc_info=True)

        # Undo what this request created, so the clinic can simply try again.
        # Deleting the org also removes its location, voice config and events.
        if org_id:
            try:
                db.client.table("users").delete().eq("org_id", org_id).execute()
                db.client.table("organizations").delete().eq("id", org_id).execute()
            except Exception as cleanup_err:
                logger.error(f"Failed to clean up org {org_id}: {cleanup_err}")

        if auth_user_id:
            try:
                async with httpx.AsyncClient() as client:
                    await client.delete(
                        f"{supa_url}/auth/v1/admin/users/{auth_user_id}",
                        headers={
                            "apikey": supa_service_key,
                            "Authorization": f"Bearer {supa_service_key}",
                        },
                        timeout=5.0,
                    )
                    logger.info(f"Cleaned up auth user {auth_user_id} after failed registration")
            except Exception as cleanup_err:
                logger.error(f"Failed to clean up auth user: {cleanup_err}")

        raise HTTPException(status_code=500, detail="Registration failed. Please try again.")
