"""
WhatsApp Routes
Endpoints for sending WhatsApp messages and viewing message logs.
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Query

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
# POST /api/whatsapp/send — Send a text message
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
    message_type = "text"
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
        .eq("org_id", org_id)
        .limit(1)
        .execute()
    )
    from_wa = (loc_result.data or [{}])[0].get("whatsapp_number")
    if not from_wa:
        raise HTTPException(
            status_code=400,
            detail="No WhatsApp number configured for this location",
        )

    svc = get_whatsapp_service()

    if not msg_body:
        raise HTTPException(status_code=400, detail="body is required")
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
# GET /api/whatsapp/templates — List approved templates
# ------------------------------------------------------------------ #

@router.get("/templates")
async def list_whatsapp_templates(user: dict = Depends(require_authenticated)):
    """Message templates staff can start from."""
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
