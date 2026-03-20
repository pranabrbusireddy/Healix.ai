"""
Analytics Routes
Per-location analytics endpoints with org isolation.
All aggregation is computed on-the-fly from existing tables.
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query

from middleware.auth import require_authenticated
from services.analytics_service import get_analytics_service
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/analytics", tags=["analytics"])


# ------------------------------------------------------------------ #
# Shared org isolation check (same pattern as whatsapp/prescription routes)
# ------------------------------------------------------------------ #

async def _check_location_access(location_id: str, user: dict):
    """Verify location belongs to the authenticated user's org."""
    if user.get("role") == "platform_admin":
        return
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")
    loc = (
        db.client.table("clinic_locations")
        .select("org_id")
        .eq("id", location_id)
        .single()
        .execute()
    )
    if not loc.data or str(loc.data["org_id"]) != str(user.get("org_id")):
        raise HTTPException(status_code=403, detail="Access denied")


# ------------------------------------------------------------------ #
# GET /api/analytics/{location_id}/overview
# ------------------------------------------------------------------ #

@router.get("/{location_id}/overview")
async def get_overview(
    location_id: str,
    days: int = Query(default=30, ge=7, le=90),
    user: dict = Depends(require_authenticated),
):
    await _check_location_access(location_id, user)
    svc = get_analytics_service()
    try:
        return await svc.get_overview(location_id, days)
    except Exception as e:
        logger.error(f"Analytics overview failed for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load overview")


# ------------------------------------------------------------------ #
# GET /api/analytics/{location_id}/calls
# ------------------------------------------------------------------ #

@router.get("/{location_id}/calls")
async def get_call_analytics(
    location_id: str,
    days: int = Query(default=30, ge=7, le=90),
    user: dict = Depends(require_authenticated),
):
    await _check_location_access(location_id, user)
    svc = get_analytics_service()
    try:
        return await svc.get_call_analytics(location_id, days)
    except Exception as e:
        logger.error(f"Analytics calls failed for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load call analytics")


# ------------------------------------------------------------------ #
# GET /api/analytics/{location_id}/inquiries
# ------------------------------------------------------------------ #

@router.get("/{location_id}/inquiries")
async def get_inquiry_analytics(
    location_id: str,
    days: int = Query(default=30, ge=7, le=90),
    user: dict = Depends(require_authenticated),
):
    await _check_location_access(location_id, user)
    svc = get_analytics_service()
    try:
        return await svc.get_inquiry_analytics(location_id, days)
    except Exception as e:
        logger.error(f"Analytics inquiries failed for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load inquiry analytics")


# ------------------------------------------------------------------ #
# GET /api/analytics/{location_id}/prescriptions
# ------------------------------------------------------------------ #

@router.get("/{location_id}/prescriptions")
async def get_prescription_analytics(
    location_id: str,
    days: int = Query(default=30, ge=7, le=90),
    user: dict = Depends(require_authenticated),
):
    await _check_location_access(location_id, user)
    svc = get_analytics_service()
    try:
        return await svc.get_prescription_analytics(location_id, days)
    except Exception as e:
        logger.error(f"Analytics prescriptions failed for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load prescription analytics")


# ------------------------------------------------------------------ #
# GET /api/analytics/{location_id}/whatsapp
# ------------------------------------------------------------------ #

@router.get("/{location_id}/whatsapp")
async def get_whatsapp_analytics(
    location_id: str,
    days: int = Query(default=30, ge=7, le=90),
    user: dict = Depends(require_authenticated),
):
    await _check_location_access(location_id, user)
    svc = get_analytics_service()
    try:
        return await svc.get_whatsapp_analytics(location_id, days)
    except Exception as e:
        logger.error(f"Analytics whatsapp failed for {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load WhatsApp analytics")
