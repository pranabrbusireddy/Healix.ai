"""
Platform Admin Routes
Provides clinic management, Twilio number pool, billing overview,
and onboarding actions for platform_admin users.
"""

import logging
import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from middleware.auth import require_platform_admin
from services.supabase_service import get_supabase_service
from services.twilio_provisioning_service import get_provisioning_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin", tags=["admin"])


# ------------------------------------------------------------------ #
# Request Models
# ------------------------------------------------------------------ #

class PurchaseNumbersRequest(BaseModel):
    country: str = "US"
    quantity: int = Field(default=5, ge=1, le=20)
    areaCode: Optional[str] = None


class AssignNumberRequest(BaseModel):
    poolNumberId: str


class UpdatePlanRequest(BaseModel):
    plan: str  # free, starter, professional, enterprise


# ------------------------------------------------------------------ #
# Clinic Management
# ------------------------------------------------------------------ #

@router.get("/clinics")
async def list_clinics(
    user: dict = Depends(require_platform_admin),
    status: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """
    List all organizations with location counts and billing info.
    Supports filtering by status and search by name/email.
    """
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        query = (
            db.client.table("organizations")
            .select("*, clinic_locations(id, name, twilio_number, agent_key, agent_status)")
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
        )

        if status:
            query = query.eq("status", status)

        if search:
            # Sanitize: allow only alphanumeric, spaces, hyphens, and @ for email search
            sanitized = re.sub(r'[^a-zA-Z0-9\s@\-]', '', search).strip()[:100]
            if not sanitized:
                raise HTTPException(status_code=400, detail="Invalid search term")
            query = query.or_(
                f"name.ilike.%{sanitized}%,business_email.ilike.%{sanitized}%"
            )

        result = query.execute()
        orgs = result.data or []

        # Enrich with counts
        for org in orgs:
            locations = org.get("clinic_locations", [])
            org["locationCount"] = len(locations)
            org["activeAgents"] = sum(
                1 for loc in locations if loc.get("agent_status") == "active"
            )

        return {"clinics": orgs, "total": len(orgs)}

    except Exception as e:
        logger.error(f"Failed to list clinics: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load clinics")


@router.get("/clinics/{org_id}")
async def get_clinic_detail(org_id: str, user: dict = Depends(require_platform_admin)):
    """
    Full detail for a single organization:
    org info, locations, users, stats, onboarding events.
    """
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        # Org details
        org_result = (
            db.client.table("organizations")
            .select("*")
            .eq("id", org_id)
            .single()
            .execute()
        )
        if not org_result.data:
            raise HTTPException(status_code=404, detail="Organization not found")

        org = org_result.data

        # Locations
        locations_result = (
            db.client.table("clinic_locations")
            .select("*")
            .eq("org_id", org_id)
            .order("created_at")
            .execute()
        )
        org["locations"] = locations_result.data or []

        # Users
        users_result = (
            db.client.table("users")
            .select("id, email, first_name, last_name, role, active, created_at")
            .eq("org_id", org_id)
            .execute()
        )
        org["users"] = users_result.data or []

        # Stats
        inquiries = (
            db.client.table("patient_inquiries")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .execute()
        )
        calls = (
            db.client.table("call_logs")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .execute()
        )
        org["stats"] = {
            "totalInquiries": inquiries.count or 0,
            "totalCalls": calls.count or 0,
        }

        # Onboarding events
        events_result = (
            db.client.table("onboarding_events")
            .select("*")
            .eq("org_id", org_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        org["onboardingEvents"] = events_result.data or []

        return org

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get clinic {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load clinic details")


# ------------------------------------------------------------------ #
# Activation & Lifecycle
# ------------------------------------------------------------------ #

@router.post("/clinics/{org_id}/activate")
async def activate_clinic(org_id: str, request: Request, user: dict = Depends(require_platform_admin)):
    """
    Activate a clinic:
    1. Provision Twilio number for each location (from pool or purchase)
    2. Generate agent_key per location
    3. Configure webhooks
    4. Set org status = 'active'
    5. Log onboarding events
    """
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    provisioner = get_provisioning_service()
    now = datetime.now(timezone.utc).isoformat()

    # Get admin user ID from request body (optional)
    body = {}
    try:
        body = await request.json()
    except Exception:
        pass
    admin_user_id = body.get("adminUserId")

    try:
        # Get all locations for this org
        locations = (
            db.client.table("clinic_locations")
            .select("*")
            .eq("org_id", org_id)
            .eq("is_active", True)
            .execute()
        )

        results = []
        for loc in locations.data or []:
            # Skip already-active locations
            if loc.get("agent_status") == "active" and loc.get("twilio_number"):
                results.append({
                    "locationId": loc["id"],
                    "status": "already_active",
                    "phoneNumber": loc["twilio_number"],
                })
                continue

            try:
                provision_result = provisioner.provision_for_location(
                    location_id=loc["id"],
                    org_id=org_id,
                    admin_user_id=admin_user_id,
                )
                results.append({
                    "locationId": loc["id"],
                    "status": "provisioned",
                    **provision_result,
                })
            except Exception as e:
                logger.error(f"Failed to provision location {loc['id']}: {e}")
                results.append({
                    "locationId": loc["id"],
                    "status": "error",
                    "error": str(e),
                })

        # Update org status
        db.client.table("organizations").update({
            "status": "active",
            "activated_at": now,
            "activated_by": admin_user_id,
            "updated_at": now,
        }).eq("id", org_id).execute()

        # Log activation event
        db.client.table("onboarding_events").insert({
            "org_id": org_id,
            "event_type": "activated",
            "performed_by": admin_user_id,
            "details": {"locations_provisioned": len(results)},
            "created_at": now,
        }).execute()

        return {"success": True, "results": results}

    except Exception as e:
        logger.error(f"Activation failed for org {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Activation failed")


@router.post("/clinics/{org_id}/suspend")
async def suspend_clinic(org_id: str, request: Request, user: dict = Depends(require_platform_admin)):
    """Suspend a clinic — pauses all agents."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    now = datetime.now(timezone.utc).isoformat()
    body = {}
    try:
        body = await request.json()
    except Exception:
        pass

    try:
        # Update org status
        db.client.table("organizations").update({
            "status": "suspended",
            "updated_at": now,
        }).eq("id", org_id).execute()

        # Pause all agents
        db.client.table("clinic_locations").update({
            "agent_status": "paused",
            "updated_at": now,
        }).eq("org_id", org_id).execute()

        # Log event
        db.client.table("onboarding_events").insert({
            "org_id": org_id,
            "event_type": "suspended",
            "performed_by": body.get("adminUserId"),
            "details": {"reason": body.get("reason", "")},
            "created_at": now,
        }).execute()

        return {"success": True}

    except Exception as e:
        logger.error(f"Suspend failed for org {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Suspend failed")


@router.post("/clinics/{org_id}/reactivate")
async def reactivate_clinic(org_id: str, request: Request, user: dict = Depends(require_platform_admin)):
    """Reactivate a suspended clinic."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    now = datetime.now(timezone.utc).isoformat()
    body = {}
    try:
        body = await request.json()
    except Exception:
        pass

    try:
        db.client.table("organizations").update({
            "status": "active",
            "updated_at": now,
        }).eq("id", org_id).execute()

        # Resume agents that were paused
        db.client.table("clinic_locations").update({
            "agent_status": "active",
            "updated_at": now,
        }).eq("org_id", org_id).eq("agent_status", "paused").execute()

        db.client.table("onboarding_events").insert({
            "org_id": org_id,
            "event_type": "reactivated",
            "performed_by": body.get("adminUserId"),
            "created_at": now,
        }).execute()

        return {"success": True}

    except Exception as e:
        logger.error(f"Reactivate failed for org {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Reactivation failed")


# ------------------------------------------------------------------ #
# Twilio Number Pool
# ------------------------------------------------------------------ #

@router.get("/twilio/pool")
async def get_twilio_pool(user: dict = Depends(require_platform_admin)):
    """Get all numbers in the Twilio pool with status summary."""
    provisioner = get_provisioning_service()

    try:
        numbers = provisioner.get_pool_numbers()
        status = provisioner.get_pool_status()
        return {"numbers": numbers, **status}
    except Exception as e:
        logger.error(f"Failed to get Twilio pool: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load Twilio pool")


@router.post("/twilio/pool/purchase")
async def purchase_numbers_to_pool(body: PurchaseNumbersRequest, user: dict = Depends(require_platform_admin)):
    """Purchase numbers from Twilio and add to the pool."""
    provisioner = get_provisioning_service()

    try:
        purchased = provisioner.purchase_numbers_to_pool(
            country=body.country,
            quantity=body.quantity,
            area_code=body.areaCode,
        )
        return {
            "success": True,
            "purchased": len(purchased),
            "numbers": purchased,
        }
    except Exception as e:
        logger.error(f"Failed to purchase numbers: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/twilio/search")
async def search_twilio_numbers(
    user: dict = Depends(require_platform_admin),
    country: str = "US",
    area_code: Optional[str] = None,
    limit: int = 10,
):
    """Search for available Twilio numbers without purchasing."""
    provisioner = get_provisioning_service()

    try:
        numbers = provisioner.search_available_numbers(
            country=country,
            area_code=area_code,
            limit=limit,
        )
        return {"numbers": numbers}
    except Exception as e:
        logger.error(f"Number search failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/twilio/assign/{location_id}")
async def assign_number_to_location(location_id: str, body: AssignNumberRequest, user: dict = Depends(require_platform_admin)):
    """Manually assign a pool number to a specific location."""
    db = get_supabase_service()
    provisioner = get_provisioning_service()

    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    now = datetime.now(timezone.utc).isoformat()

    try:
        # Get pool number
        pool_result = (
            db.client.table("twilio_number_pool")
            .select("*")
            .eq("id", body.poolNumberId)
            .eq("status", "available")
            .single()
            .execute()
        )
        if not pool_result.data:
            raise HTTPException(status_code=404, detail="Number not found or already assigned")

        pool_number = pool_result.data
        agent_key = provisioner.generate_agent_key()

        # Configure webhook
        provisioner.configure_webhook(pool_number["twilio_sid"], agent_key)

        # Update pool entry
        db.client.table("twilio_number_pool").update({
            "status": "assigned",
            "assigned_to_location": location_id,
            "assigned_at": now,
        }).eq("id", body.poolNumberId).execute()

        # Update location
        db.client.table("clinic_locations").update({
            "twilio_number": pool_number["phone_number"],
            "twilio_number_sid": pool_number["twilio_sid"],
            "agent_key": agent_key,
            "webhook_configured": True,
            "agent_status": "active",
            "updated_at": now,
        }).eq("id", location_id).execute()

        return {
            "success": True,
            "phoneNumber": pool_number["phone_number"],
            "agentKey": agent_key,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Number assignment failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Assignment failed")


# ------------------------------------------------------------------ #
# Billing
# ------------------------------------------------------------------ #

@router.get("/billing/overview")
async def billing_overview(user: dict = Depends(require_platform_admin)):
    """Aggregate billing stats across all organizations."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        orgs = (
            db.client.table("organizations")
            .select("id, name, plan, billing_plan, billing_status, stripe_subscription_id")
            .eq("is_active", True)
            .execute()
        )

        org_list = orgs.data or []
        active_subs = sum(1 for o in org_list if o.get("billing_status") == "active")
        plan_counts = {}
        for o in org_list:
            p = o.get("billing_plan") or o.get("plan") or "free"
            plan_counts[p] = plan_counts.get(p, 0) + 1

        return {
            "totalOrgs": len(org_list),
            "activeSubscriptions": active_subs,
            "planDistribution": plan_counts,
            "orgs": org_list,
        }

    except Exception as e:
        logger.error(f"Billing overview failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load billing")


@router.get("/billing/{org_id}")
async def get_clinic_billing(org_id: str, user: dict = Depends(require_platform_admin)):
    """Get billing detail for a specific organization."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        result = (
            db.client.table("organizations")
            .select(
                "id, name, plan, billing_plan, billing_status, "
                "stripe_customer_id, stripe_subscription_id, trial_ends_at"
            )
            .eq("id", org_id)
            .single()
            .execute()
        )
        if not result.data:
            raise HTTPException(status_code=404, detail="Organization not found")
        return result.data

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Billing detail failed for {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load billing")


@router.post("/billing/{org_id}/update-plan")
async def update_clinic_plan(org_id: str, body: UpdatePlanRequest, user: dict = Depends(require_platform_admin)):
    """Update an organization's billing plan."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    valid_plans = ["free", "starter", "professional", "enterprise"]
    if body.plan not in valid_plans:
        raise HTTPException(status_code=400, detail=f"Invalid plan. Must be one of: {valid_plans}")

    try:
        db.client.table("organizations").update({
            "billing_plan": body.plan,
            "plan": body.plan,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", org_id).execute()

        return {"success": True, "plan": body.plan}

    except Exception as e:
        logger.error(f"Plan update failed for {org_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Plan update failed")


# ------------------------------------------------------------------ #
# Platform Stats
# ------------------------------------------------------------------ #

@router.get("/stats")
async def platform_stats(user: dict = Depends(require_platform_admin)):
    """Platform-wide aggregate stats."""
    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        orgs = (
            db.client.table("organizations")
            .select("id, status", count="exact")
            .execute()
        )
        active_orgs = (
            db.client.table("organizations")
            .select("id", count="exact")
            .eq("status", "active")
            .execute()
        )
        pending_orgs = (
            db.client.table("organizations")
            .select("id", count="exact")
            .eq("status", "pending_setup")
            .execute()
        )
        total_inquiries = (
            db.client.table("patient_inquiries")
            .select("id", count="exact")
            .execute()
        )
        total_calls = (
            db.client.table("call_logs")
            .select("id", count="exact")
            .execute()
        )
        total_locations = (
            db.client.table("clinic_locations")
            .select("id", count="exact")
            .eq("is_active", True)
            .execute()
        )

        return {
            "totalOrgs": orgs.count or 0,
            "activeOrgs": active_orgs.count or 0,
            "pendingOrgs": pending_orgs.count or 0,
            "totalInquiries": total_inquiries.count or 0,
            "totalCalls": total_calls.count or 0,
            "totalLocations": total_locations.count or 0,
        }

    except Exception as e:
        logger.error(f"Platform stats failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to load stats")
