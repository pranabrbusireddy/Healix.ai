"""
Registration Routes
Handles self-service clinic registration for the SaaS platform.
Creates auth user + organization + default location + default voice config + user profile.
All in one atomic backend call — no frontend Supabase auth needed.
"""

import os
import re
import logging
import traceback
import random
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

    slug = _slugify(body.clinicName)
    if not slug:
        raise HTTPException(status_code=400, detail="Invalid clinic name")

    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    auth_user_id = None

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
            logger.error(f"User profile insert returned no data for {body.email}")

        # 8. Generate OTP and send verification email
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

        sendgrid_key = os.getenv("SENDGRID_API_KEY", "").strip()
        if not sendgrid_key:
            logger.warning("Email verification disabled — SENDGRID_API_KEY not set")
        else:
            try:
                email_svc = get_email_service()
                send_result = email_svc.send_verification_email(body.email, otp_code)
                if not send_result.get("success"):
                    logger.error(f"Failed to send verification email to {body.email}: {send_result}")
            except Exception as e:
                logger.error(f"SendGrid error during registration for {body.email}: {e}")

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

        # Clean up the auth user if org/profile creation failed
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

        if "duplicate" in str(e).lower() or "unique" in str(e).lower():
            raise HTTPException(
                status_code=409,
                detail="A clinic with this name already exists. Please choose a different name.",
            )
        raise HTTPException(status_code=500, detail="Registration failed. Please try again.")
