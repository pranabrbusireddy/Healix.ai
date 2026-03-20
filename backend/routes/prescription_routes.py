"""
Prescription Routes
CRUD endpoints for prescriptions + on-the-fly A5 PDF generation.
Includes a signed public PDF endpoint for WhatsApp media delivery.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import Response

from middleware.auth import require_authenticated
from services.prescription_service import get_prescription_service
from services.whatsapp_service import WhatsAppService

try:
    from backend.middleware.rate_limiter import limiter
except ImportError:
    from middleware.rate_limiter import limiter

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/prescriptions", tags=["prescriptions"])


# ------------------------------------------------------------------ #
# POST /api/prescriptions — Create prescription
# ------------------------------------------------------------------ #

@router.post("")
async def create_prescription(request: Request, user: dict = Depends(require_authenticated)):
    """Create a new prescription."""
    body = await request.json()

    # Validate required fields
    for field in ("locationId", "orgId", "doctorName", "patientName"):
        if not body.get(field):
            raise HTTPException(status_code=400, detail=f"{field} is required")

    # Org access check
    if user.get("role") != "platform_admin" and str(user.get("org_id")) != str(body["orgId"]):
        raise HTTPException(status_code=403, detail="Access denied")

    svc = get_prescription_service()
    try:
        prescription = await svc.create_prescription(body, str(user["id"]))
        return {"success": True, "prescription": prescription}
    except Exception as e:
        logger.error(f"Failed to create prescription: {e}")
        raise HTTPException(status_code=500, detail="Failed to create prescription")


# ------------------------------------------------------------------ #
# GET /api/prescriptions/templates/{specialty_key}
# ------------------------------------------------------------------ #

@router.get("/templates/{specialty_key}")
async def get_specialty_templates(specialty_key: str, user: dict = Depends(require_authenticated)):
    """Get medication templates and diagnosis codes for a specialty."""
    svc = get_prescription_service()
    try:
        templates = await svc.get_specialty_templates(specialty_key)
        if not templates:
            raise HTTPException(status_code=404, detail="Specialty not found")
        return templates
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get templates for {specialty_key}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load templates")


# ------------------------------------------------------------------ #
# GET /api/prescriptions/location/{location_id}
# ------------------------------------------------------------------ #

@router.get("/location/{location_id}")
async def list_prescriptions(
    location_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: dict = Depends(require_authenticated),
):
    """List prescriptions for a location (paginated)."""
    # Org access check: verify location belongs to user's org
    if user.get("role") != "platform_admin":
        from services.supabase_service import get_supabase_service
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

    svc = get_prescription_service()
    try:
        rows, total = await svc.list_prescriptions(location_id, limit, offset)
        return {"prescriptions": rows, "total": total, "limit": limit, "offset": offset}
    except Exception as e:
        logger.error(f"Failed to list prescriptions for location {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load prescriptions")


# ------------------------------------------------------------------ #
# GET /api/prescriptions/{prescription_id}
# ------------------------------------------------------------------ #

@router.get("/{prescription_id}")
async def get_prescription(prescription_id: str, user: dict = Depends(require_authenticated)):
    """Get a single prescription."""
    org_id = str(user.get("org_id", ""))
    if user.get("role") == "platform_admin":
        # Platform admins can access any org — use a broad lookup
        svc = get_prescription_service()
        db = svc._get_db()
        result = db.client.table("prescriptions").select("*").eq("id", prescription_id).single().execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Prescription not found")
        return result.data

    svc = get_prescription_service()
    try:
        prescription = await svc.get_prescription(prescription_id, org_id)
        if not prescription:
            raise HTTPException(status_code=404, detail="Prescription not found")
        return prescription
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get prescription {prescription_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load prescription")


# ------------------------------------------------------------------ #
# GET /api/prescriptions/{prescription_id}/pdf
# ------------------------------------------------------------------ #

@router.get("/{prescription_id}/pdf")
@limiter.limit("30/minute")
async def get_prescription_pdf(request: Request, prescription_id: str, user: dict = Depends(require_authenticated)):
    """Generate and stream an A5 PDF for a prescription."""
    org_id = str(user.get("org_id", ""))
    svc = get_prescription_service()

    # Fetch prescription
    try:
        if user.get("role") == "platform_admin":
            db = svc._get_db()
            result = db.client.table("prescriptions").select("*").eq("id", prescription_id).single().execute()
            prescription = result.data
        else:
            prescription = await svc.get_prescription(prescription_id, org_id)
    except Exception as e:
        logger.error(f"Failed to fetch prescription for PDF: {e}")
        raise HTTPException(status_code=500, detail="Failed to load prescription")

    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")

    # Fetch clinic/location info for header
    try:
        db = svc._get_db()
        org_result = db.client.table("organizations").select("name").eq("id", prescription["org_id"]).single().execute()
        loc_result = db.client.table("clinic_locations").select("name, address, phone").eq("id", prescription["location_id"]).single().execute()

        clinic_name = org_result.data["name"] if org_result.data else "Clinic"
        loc = loc_result.data or {}
        parts = [loc.get("name", ""), loc.get("address", ""), loc.get("phone", "")]
        clinic_address = " | ".join(filter(None, parts))
    except Exception:
        clinic_name = "Clinic"
        clinic_address = ""

    # Generate PDF
    try:
        pdf_bytes = svc.generate_pdf(prescription, clinic_name, clinic_address)
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate PDF")

    patient_name = prescription.get("patient_name", "patient").replace(" ", "_")
    filename = f"Rx_{patient_name}_{prescription_id[:8]}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
        },
    )


# ------------------------------------------------------------------ #
# GET /api/prescriptions/{prescription_id}/pdf/public?token=...
# ------------------------------------------------------------------ #

@router.get("/{prescription_id}/pdf/public")
@limiter.limit("10/minute")
async def get_prescription_pdf_public(request: Request, prescription_id: str, token: str = Query(...)):
    """
    Public PDF endpoint for WhatsApp media delivery.
    Validates a short-lived HMAC token (5-minute TTL) instead of auth.
    Twilio fetches this URL when delivering a media message.
    """
    if not WhatsAppService.verify_pdf_token(prescription_id, token):
        raise HTTPException(status_code=403, detail="Invalid or expired token")

    svc = get_prescription_service()

    # Fetch prescription (no org access check — token is the auth)
    try:
        db = svc._get_db()
        result = (
            db.client.table("prescriptions")
            .select("*")
            .eq("id", prescription_id)
            .single()
            .execute()
        )
        prescription = result.data
    except Exception as e:
        logger.error(f"Public PDF: failed to fetch prescription: {e}")
        raise HTTPException(status_code=500, detail="Failed to load prescription")

    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")

    # Fetch clinic info
    try:
        org_result = db.client.table("organizations").select("name").eq("id", prescription["org_id"]).single().execute()
        loc_result = db.client.table("clinic_locations").select("name, address, phone").eq("id", prescription["location_id"]).single().execute()
        clinic_name = org_result.data["name"] if org_result.data else "Clinic"
        loc = loc_result.data or {}
        clinic_address = " | ".join(filter(None, [loc.get("name", ""), loc.get("address", ""), loc.get("phone", "")]))
    except Exception:
        clinic_name = "Clinic"
        clinic_address = ""

    # Generate PDF
    try:
        pdf_bytes = svc.generate_pdf(prescription, clinic_name, clinic_address)
    except Exception as e:
        logger.error(f"Public PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate PDF")

    patient_name = prescription.get("patient_name", "patient").replace(" ", "_")
    filename = f"Rx_{patient_name}_{prescription_id[:8]}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{filename}"',
        },
    )


# ------------------------------------------------------------------ #
# PUT /api/prescriptions/{prescription_id}
# ------------------------------------------------------------------ #

@router.put("/{prescription_id}")
async def update_prescription(
    prescription_id: str, request: Request, user: dict = Depends(require_authenticated)
):
    """Update a prescription (draft only)."""
    org_id = str(user.get("org_id", ""))
    if user.get("role") == "platform_admin":
        # Fetch org_id from the prescription itself
        svc = get_prescription_service()
        db = svc._get_db()
        result = db.client.table("prescriptions").select("org_id").eq("id", prescription_id).single().execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Prescription not found")
        org_id = result.data["org_id"]

    body = await request.json()
    svc = get_prescription_service()
    try:
        updated = await svc.update_prescription(prescription_id, org_id, body)
        if not updated:
            raise HTTPException(status_code=404, detail="Prescription not found")
        return {"success": True, "prescription": updated}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update prescription {prescription_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update prescription")
