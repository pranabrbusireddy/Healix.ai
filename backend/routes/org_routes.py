"""
Organization Routes
Provides org/location data for authenticated users.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request

from middleware.auth import require_authenticated, require_org_access
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/org", tags=["organization"])


@router.get("/locations/{org_id}")
async def get_org_locations(org_id: str, user: dict = Depends(require_org_access("org_id"))):
    """Get all active locations for an organization."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        locations = await db.get_org_locations(org_id)
        return {"locations": locations}
    except Exception as e:
        logger.error(f"Failed to get locations for org {org_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load locations")


@router.get("/details/{org_id}")
async def get_org_details(org_id: str, user: dict = Depends(require_org_access("org_id"))):
    """Get organization details."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        result = db.client.table("organizations").select("*").eq("id", org_id).single().execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Organization not found")
        return result.data
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get org {org_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load organization")


@router.post("/locations/{org_id}")
async def add_location(org_id: str, request: Request, user: dict = Depends(require_org_access("org_id"))):
    """Add a new location to an organization."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    body = await request.json()
    name = body.get("name", "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Location name is required")

    slug = name.lower().replace(" ", "-")[:100]

    try:
        location = await db.create_clinic_location(
            org_id=org_id,
            name=name,
            slug=slug,
            notification_email=body.get("notificationEmail", ""),
            twilio_number=body.get("twilioNumber", ""),
        )
        return {"success": True, "location": location}
    except Exception as e:
        logger.error(f"Failed to add location for org {org_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to create location")


@router.get("/locations/{org_id}/{location_id}")
async def get_location_detail(
    org_id: str,
    location_id: str,
    user: dict = Depends(require_org_access("org_id")),
):
    """Get full details for a single location."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        result = (
            db.client.table("clinic_locations")
            .select("*")
            .eq("id", location_id)
            .eq("org_id", org_id)
            .single()
            .execute()
        )
        if not result.data:
            raise HTTPException(status_code=404, detail="Location not found")
        return result.data
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get location {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load location")


@router.put("/locations/{org_id}/{location_id}")
async def update_location(
    org_id: str,
    location_id: str,
    request: Request,
    user: dict = Depends(require_org_access("org_id")),
):
    """Update a location's settings."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    body = await request.json()

    # Whitelist allowed fields and map camelCase → snake_case
    field_map = {
        "name": "name",
        "address": "address",
        "phone": "phone",
        "pincode": "pincode",
        "notificationEmail": "notification_email",
        "businessHours": "business_hours",
        "whatsappNumber": "whatsapp_number",
        "timezone": "timezone",
        "specialtyKey": "specialty_key",
        "ringDelaySeconds": "ring_delay_seconds",
    }

    updates = {}
    for camel, snake in field_map.items():
        if camel in body:
            updates[snake] = body[camel]

    if not updates:
        raise HTTPException(status_code=400, detail="No valid fields to update")

    # Validate ringDelaySeconds range
    if "ring_delay_seconds" in updates:
        rds = updates["ring_delay_seconds"]
        if not isinstance(rds, (int, float)) or int(rds) < 0 or int(rds) > 120:
            raise HTTPException(
                status_code=422,
                detail="ringDelaySeconds must be between 0 and 120 inclusive",
            )
        updates["ring_delay_seconds"] = int(rds)

    # Validate name if provided
    if "name" in updates:
        name = (updates["name"] or "").strip()
        if not name:
            raise HTTPException(status_code=400, detail="Location name cannot be empty")
        updates["name"] = name

    try:
        location = await db.update_clinic_location(location_id, org_id, updates)
        return {"success": True, "location": location}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update location {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update location")


@router.delete("/locations/{org_id}/{location_id}")
async def deactivate_location(
    org_id: str,
    location_id: str,
    user: dict = Depends(require_org_access("org_id")),
):
    """Soft-delete a location (set is_active = false)."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        await db.deactivate_clinic_location(location_id, org_id)
        return {"success": True}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to deactivate location {location_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to deactivate location")


@router.get("/stats/{org_id}")
async def get_org_stats(org_id: str, user: dict = Depends(require_org_access("org_id"))):
    """Get aggregate stats for an organization."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        # Count inquiries
        inquiries = (
            db.client.table("patient_inquiries")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .execute()
        )

        # Count calls
        calls = (
            db.client.table("call_logs")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .execute()
        )

        # Count locations
        locations = (
            db.client.table("clinic_locations")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .eq("is_active", True)
            .execute()
        )

        return {
            "totalInquiries": inquiries.count or 0,
            "totalCalls": calls.count or 0,
            "activeLocations": locations.count or 0,
        }
    except Exception as e:
        logger.error(f"Failed to get stats for org {org_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to load stats")
