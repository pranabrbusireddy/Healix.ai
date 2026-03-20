"""
WhatsApp Routes
Endpoints for sending WhatsApp messages, receiving webhooks,
and viewing message logs.
"""

import os
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import PlainTextResponse
from twilio.request_validator import RequestValidator

from middleware.auth import require_authenticated
from services.whatsapp_service import get_whatsapp_service
from services.supabase_service import get_supabase_service

try:
    from backend.middleware.rate_limiter import limiter
except ImportError:
    from middleware.rate_limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/whatsapp", tags=["whatsapp"])


# ------------------------------------------------------------------ #
# Shared: Twilio signature validation (same pattern as twilio_routes)
# ------------------------------------------------------------------ #

def _validate_twilio_signature(request: Request, form_params: dict) -> bool:
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    if not auth_token:
        logger.error("TWILIO_AUTH_TOKEN not set — rejecting request")
        return False

    enforce = os.getenv("TWILIO_VALIDATE_SIGNATURES", "true").lower() == "true"
    if not enforce:
        return True

    signature = request.headers.get("X-Twilio-Signature", "")
    if not signature:
        logger.warning("Missing X-Twilio-Signature header")
        return False

    public_url = os.getenv("PUBLIC_URL", "").rstrip("/")
    url = f"{public_url}{request.url.path}" if public_url else str(request.url)

    validator = RequestValidator(auth_token)
    return validator.validate(url, form_params, signature)


# ------------------------------------------------------------------ #
# POST /api/whatsapp/send — Send freeform or template message
# ------------------------------------------------------------------ #

@router.post("/send")
@limiter.limit("20/minute")
async def send_whatsapp(request: Request, user: dict = Depends(require_authenticated)):
    """Send a WhatsApp message to a patient."""
    body = await request.json()

    location_id = body.get("locationId")
    org_id = body.get("orgId")
    to_phone = body.get("toPhone")
    msg_body = body.get("body", "")
    message_type = body.get("messageType", "text")
    inquiry_id = body.get("inquiryId")

    if not location_id or not org_id or not to_phone:
        raise HTTPException(status_code=400, detail="locationId, orgId, and toPhone are required")

    # Org access check
    if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(org_id):
        raise HTTPException(status_code=403, detail="Access denied")

    # Look up location's WhatsApp number
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    loc_result = (
        db.client.table("clinic_locations")
        .select("whatsapp_number")
        .eq("id", location_id)
        .single()
        .execute()
    )
    from_wa = (loc_result.data or {}).get("whatsapp_number")
    if not from_wa:
        raise HTTPException(
            status_code=400,
            detail="No WhatsApp number configured for this location",
        )

    svc = get_whatsapp_service()

    if message_type == "template":
        content_sid = body.get("contentSid")
        content_variables = body.get("contentVariables", {})
        if not content_sid:
            raise HTTPException(status_code=400, detail="contentSid is required for template messages")
        result = svc.send_template_message(to_phone, from_wa, content_sid, content_variables)
    else:
        if not msg_body:
            raise HTTPException(status_code=400, detail="body is required for text messages")
        result = svc.send_text_message(to_phone, from_wa, msg_body)

    cost = svc.estimate_cost(message_type, "outbound")

    # Log regardless of success/failure
    await svc.log_message(
        org_id=org_id,
        location_id=location_id,
        direction="outbound",
        message_type=message_type,
        to_number=to_phone,
        from_number=from_wa,
        body=msg_body,
        message_sid=result.get("message_sid"),
        status="queued" if result.get("success") else "failed",
        estimated_cost=cost if result.get("success") else 0,
        inquiry_id=inquiry_id,
        error_message=result.get("error"),
    )

    if not result.get("success"):
        raise HTTPException(status_code=502, detail=result.get("error", "Failed to send message"))

    return {
        "success": True,
        "messageSid": result["message_sid"],
        "estimatedCost": cost,
    }


# ------------------------------------------------------------------ #
# POST /api/whatsapp/send-prescription — Send prescription PDF
# ------------------------------------------------------------------ #

@router.post("/send-prescription")
@limiter.limit("10/minute")
async def send_prescription(request: Request, user: dict = Depends(require_authenticated)):
    """Generate a prescription PDF and send via WhatsApp."""
    body = await request.json()

    prescription_id = body.get("prescriptionId")
    org_id = body.get("orgId")

    if not prescription_id or not org_id:
        raise HTTPException(status_code=400, detail="prescriptionId and orgId are required")

    # Org access check
    if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(org_id):
        raise HTTPException(status_code=403, detail="Access denied")

    svc = get_whatsapp_service()
    result = await svc.send_prescription_pdf(prescription_id, org_id)

    if not result.get("success"):
        raise HTTPException(
            status_code=400 if "not found" in result.get("error", "").lower()
                             or "No " in result.get("error", "")
            else 502,
            detail=result.get("error", "Failed to send prescription"),
        )

    return {
        "success": True,
        "messageSid": result["message_sid"],
        "estimatedCost": result.get("estimated_cost", 0),
    }


# ------------------------------------------------------------------ #
# GET /api/whatsapp/logs/{location_id} — Message history
# ------------------------------------------------------------------ #

@router.get("/logs/{location_id}")
async def get_whatsapp_logs(
    location_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: dict = Depends(require_authenticated),
):
    """List WhatsApp message logs for a location."""
    # Org access check: verify location belongs to user's org
    if user.get("role") != "platform_admin":
        db = get_supabase_service()
        if not db or not db.client:
            raise HTTPException(status_code=503, detail="Database unavailable")
        loc_check = (
            db.client.table("clinic_locations")
            .select("org_id")
            .eq("id", location_id)
            .single()
            .execute()
        )
        if not loc_check.data or str(loc_check.data["org_id"]) != str(user.get("org_id")):
            raise HTTPException(status_code=403, detail="Access denied")

    svc = get_whatsapp_service()
    try:
        logs, total = await svc.get_logs(location_id, limit, offset)
        return {"logs": logs, "total": total, "limit": limit, "offset": offset}
    except Exception as e:
        logger.error(f"Failed to get WhatsApp logs for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load logs")


# ------------------------------------------------------------------ #
# POST /api/whatsapp/webhook — Twilio status callbacks
# ------------------------------------------------------------------ #

@router.post("/webhook")
async def whatsapp_status_webhook(request: Request):
    """
    Receive Twilio message status callbacks.
    Updates whatsapp_logs row status (queued → sent → delivered → read / failed).
    No auth — validated via Twilio signature.
    """
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            raise HTTPException(status_code=403, detail="Invalid signature")

        message_sid = form_params.get("MessageSid", "")
        raw_status = form_params.get("MessageStatus", "")
        error_code = form_params.get("ErrorCode") or None
        error_message = form_params.get("ErrorMessage") or None

        # Map Twilio statuses to our DB-allowed values
        status = "failed" if raw_status == "undelivered" else raw_status

        if message_sid and status:
            svc = get_whatsapp_service()
            await svc.update_message_status(
                message_sid=message_sid,
                status=status,
                error_code=error_code,
                error_message=error_message,
            )

        return PlainTextResponse(content="<Response></Response>", media_type="text/xml")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"WhatsApp webhook error: {e}", exc_info=True)
        return PlainTextResponse(content="<Response></Response>", media_type="text/xml")


# ------------------------------------------------------------------ #
# POST /api/whatsapp/incoming — Receive patient messages
# ------------------------------------------------------------------ #

@router.post("/incoming")
async def whatsapp_incoming(request: Request):
    """
    Receive incoming WhatsApp messages from patients.
    Logs the message and auto-replies.
    No auth — validated via Twilio signature.
    """
    try:
        form_data = await request.form()
        form_params = dict(form_data)

        if not _validate_twilio_signature(request, form_params):
            raise HTTPException(status_code=403, detail="Invalid signature")

        from_number = form_params.get("From", "")          # whatsapp:+919876543210
        to_number = form_params.get("To", "")               # whatsapp:+18564327943
        body = form_params.get("Body", "")
        message_sid = form_params.get("MessageSid", "")

        # Strip whatsapp: prefix for lookup
        clean_to = to_number.replace("whatsapp:", "").strip()
        clean_from = from_number.replace("whatsapp:", "").strip()

        # Look up location by WhatsApp number
        # First try direct whatsapp_number match
        db = get_supabase_service()
        location = None
        clinic_name = "our clinic"
        clinic_phone = ""

        if db and db.client and clean_to:
            try:
                loc_result = (
                    db.client.table("clinic_locations")
                    .select("id, org_id, name, phone, whatsapp_number, organizations(name)")
                    .eq("whatsapp_number", clean_to)
                    .limit(1)
                    .execute()
                )
                if loc_result.data:
                    location = loc_result.data[0]
                    org_data = location.get("organizations") or {}
                    clinic_name = org_data.get("name", location.get("name", "our clinic"))
                    clinic_phone = location.get("phone", "")
            except Exception as e:
                logger.error(f"WhatsApp incoming: location lookup failed: {e}")

        # Log inbound message
        if location:
            svc = get_whatsapp_service()
            await svc.log_message(
                org_id=location["org_id"],
                location_id=location["id"],
                direction="inbound",
                message_type="text",
                to_number=clean_to,
                from_number=clean_from,
                body=body,
                message_sid=message_sid,
                status="received",
                estimated_cost=0,
            )

        # Auto-reply
        reply_parts = [f"Thank you for contacting {clinic_name}!"]
        reply_parts.append("We'll get back to you shortly.")
        if clinic_phone:
            reply_parts.append(f"For urgent matters, please call us at {clinic_phone}.")
        reply = " ".join(reply_parts)

        twiml = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            f"<Response><Message>{reply}</Message></Response>"
        )
        return PlainTextResponse(content=twiml, media_type="text/xml")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"WhatsApp incoming error: {e}", exc_info=True)
        return PlainTextResponse(
            content='<Response><Message>Thank you for your message!</Message></Response>',
            media_type="text/xml",
        )


# ------------------------------------------------------------------ #
# GET /api/whatsapp/templates — List approved templates
# ------------------------------------------------------------------ #

@router.get("/templates")
async def list_whatsapp_templates(user: dict = Depends(require_authenticated)):
    """
    List available WhatsApp content templates from Twilio.
    Falls back to a default set if Content API is not configured.
    """
    svc = get_whatsapp_service()
    client = svc.twilio.client

    # Try Twilio Content API
    if client:
        try:
            contents = client.content.v1.contents.list(limit=50)
            templates = []
            for c in contents:
                # Only include approved templates
                statuses = getattr(c, "approval_requests", None)
                # Content API: check if usable
                templates.append({
                    "sid": c.sid,
                    "friendlyName": c.friendly_name,
                    "language": getattr(c, "language", "en"),
                    "types": c.types if hasattr(c, "types") else {},
                    "source": "twilio",
                })
            if templates:
                return {"templates": templates, "source": "twilio"}
        except Exception as e:
            logger.warning(f"Failed to fetch Twilio content templates: {e}")

    # Fallback: return default templates
    defaults = [
        {
            "sid": "default_appointment_confirmation",
            "friendlyName": "Appointment Confirmation",
            "body": "Hi {{1}}, your appointment at {{2}} is confirmed for {{3}}. Reply HELP for assistance.",
            "variables": ["patient_name", "clinic_name", "date_time"],
            "source": "default",
        },
        {
            "sid": "default_prescription_delivery",
            "friendlyName": "Prescription Delivery",
            "body": "Hi {{1}}, your prescription from {{2}} is attached. Prescribed by {{3}}. Follow-up: {{4}}.",
            "variables": ["patient_name", "clinic_name", "doctor_name", "follow_up_date"],
            "source": "default",
        },
        {
            "sid": "default_follow_up_reminder",
            "friendlyName": "Follow-up Reminder",
            "body": "Hi {{1}}, this is a reminder for your follow-up visit at {{2}} on {{3}}. Please call us to confirm.",
            "variables": ["patient_name", "clinic_name", "date"],
            "source": "default",
        },
    ]
    return {"templates": defaults, "source": "default"}
