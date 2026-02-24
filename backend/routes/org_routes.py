"""
Organization Routes
Provides org/location data for authenticated users.
"""

import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/org", tags=["organization"])


@router.get("/locations/{org_id}")
async def get_org_locations(org_id: str):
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
async def get_org_details(org_id: str):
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
async def add_location(org_id: str, request: Request):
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


@router.get("/stats/{org_id}")
async def get_org_stats(org_id: str):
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
