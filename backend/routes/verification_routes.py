"""
Email Verification Routes
Handles OTP-based email verification for clinic registration.
Set EMAIL_VERIFICATION_ENABLED=false in .env to bypass OTP checks.
"""

import os
import random
import logging
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from fastapi import Request

from services.supabase_service import get_supabase_service
from services.email_service import get_email_service

def _verification_enabled() -> bool:
    return os.getenv("EMAIL_VERIFICATION_ENABLED", "false").lower() == "true"

try:
    from backend.middleware.rate_limiter import limiter
except ImportError:
    from middleware.rate_limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/verify", tags=["verification"])

_secure_random = random.SystemRandom()


class VerifyEmailRequest(BaseModel):
    email: str
    code: str


class ResendOTPRequest(BaseModel):
    email: str


class CheckVerificationRequest(BaseModel):
    email: str


@router.post("/email")
@limiter.limit("10/minute")
async def verify_email(request: Request, body: VerifyEmailRequest):
    """Validate OTP code and mark user email as verified."""
    # Bypass when email verification is disabled
    if not _verification_enabled():
        db = get_supabase_service()
        if db and db.client:
            email = body.email.strip().lower()
            db.client.table("users").update(
                {"email_verified": True, "updated_at": datetime.now(timezone.utc).isoformat()}
            ).eq("email", email).execute()
        return {"success": True, "verified": True, "message": "Email verification bypassed"}

    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    email = body.email.strip().lower()
    code = body.code.strip()

    # Find the most recent active code for this email
    result = (
        db.client.table("email_verification_codes")
        .select("*")
        .eq("email", email)
        .is_("verified_at", "null")
        .gte("expires_at", datetime.now(timezone.utc).isoformat())
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="No pending verification found. Please request a new code.",
        )

    row = result.data[0]

    # Check attempt limit
    if row["attempts"] >= row["max_attempts"]:
        raise HTTPException(
            status_code=429,
            detail="Too many attempts. Please request a new code.",
        )

    # Increment attempts
    db.client.table("email_verification_codes").update(
        {"attempts": row["attempts"] + 1}
    ).eq("id", row["id"]).execute()

    # Validate code
    if code != row["code"]:
        remaining = row["max_attempts"] - row["attempts"] - 1
        raise HTTPException(
            status_code=422,
            detail=f"Invalid code. {remaining} attempt(s) remaining.",
        )

    # Code is correct — mark as verified
    db.client.table("email_verification_codes").update(
        {"verified_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", row["id"]).execute()

    # Set email_verified = true on the users table
    db.client.table("users").update(
        {"email_verified": True, "updated_at": datetime.now(timezone.utc).isoformat()}
    ).eq("email", email).execute()

    logger.info(f"Email verified for {email}")
    return {"success": True, "message": "Email verified successfully"}


@router.post("/resend")
@limiter.limit("3/30 minutes")
async def resend_otp(request: Request, body: ResendOTPRequest):
    """Generate a new OTP and send it via email."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    email = body.email.strip().lower()

    # Check if already verified
    user_result = (
        db.client.table("users")
        .select("email_verified")
        .eq("email", email)
        .limit(1)
        .execute()
    )

    if user_result.data and user_result.data[0].get("email_verified"):
        raise HTTPException(status_code=400, detail="Email is already verified.")

    # Rate limit: max 3 codes per 30 minutes
    cutoff = (datetime.now(timezone.utc) - timedelta(minutes=30)).isoformat()
    recent = (
        db.client.table("email_verification_codes")
        .select("id")
        .eq("email", email)
        .gte("created_at", cutoff)
        .execute()
    )

    if len(recent.data) >= 3:
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait before requesting a new code.",
        )

    # Generate new code
    otp_code = str(_secure_random.randint(100000, 999999))
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()

    db.client.table("email_verification_codes").insert({
        "email": email,
        "code": otp_code,
        "attempts": 0,
        "max_attempts": 5,
        "expires_at": expires_at,
    }).execute()

    # Send email (skip if SendGrid not configured)
    sendgrid_key = os.getenv("SENDGRID_API_KEY", "").strip()
    if not sendgrid_key:
        logger.warning("Email verification disabled — SENDGRID_API_KEY not set")
        return {"success": True, "message": "Verification code generated (email sending disabled)"}

    email_svc = get_email_service()
    try:
        send_result = email_svc.send_verification_email(email, otp_code)
    except Exception as e:
        logger.error(f"SendGrid error sending OTP to {email}: {e}")
        return {"success": True, "message": "Verification code generated (email sending failed)"}

    if not send_result.get("success"):
        logger.error(f"Failed to send OTP email to {email}: {send_result}")
        raise HTTPException(
            status_code=500,
            detail="Failed to send verification email. Please try again.",
        )

    logger.info(f"OTP resent to {email}")
    return {"success": True, "message": "Verification code sent"}


@router.post("/status")
async def check_verification_status(body: CheckVerificationRequest):
    """Check if an email address has been verified."""
    if not _verification_enabled():
        return {"verified": True}

    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    email = body.email.strip().lower()

    result = (
        db.client.table("users")
        .select("email_verified")
        .eq("email", email)
        .limit(1)
        .execute()
    )

    if not result.data:
        return {"verified": False}

    return {"verified": result.data[0].get("email_verified", False)}
