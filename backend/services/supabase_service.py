"""
Backend Supabase Service
Server-side database operations using the service role key.
Used by Twilio webhook handlers to persist patient inquiries and call logs.
Multi-tenant: all writes include org_id + location_id.
"""

import os
import logging
from datetime import datetime, timezone
from typing import Dict, Optional, Any, List

from supabase import create_client, Client

logger = logging.getLogger(__name__)


class SupabaseService:
    """Server-side Supabase client for writing patient data and call logs."""

    def __init__(self):
        self.client: Optional[Client] = None

        url = os.getenv("SUPABASE_URL")
        if not url:
            logger.warning("Supabase credentials not configured — database writes will fail")
            return

        for key_name in ["SUPABASE_SERVICE_KEY", "SUPABASE_ANON_KEY"]:
            candidate = os.getenv(key_name)
            if not candidate:
                continue
            try:
                self.client = create_client(url, candidate)
                logger.info(f"Supabase client initialised with {key_name}")
                return
            except Exception as e:
                logger.warning(f"Supabase init with {key_name} failed: {e}")

        logger.error("Could not initialise Supabase client with any available key")

    # ------------------------------------------------------------------ #
    # Organizations
    # ------------------------------------------------------------------ #

    async def create_organization(
        self,
        name: str,
        slug: str,
        business_email: str,
        city: str = "",
        state: str = "",
        num_locations: int = 1,
    ) -> Dict[str, Any]:
        """Create a new organization (clinic/practice)."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        now = datetime.now(timezone.utc).isoformat()
        row = {
            "name": name,
            "slug": slug,
            "business_email": business_email,
            "city": city,
            "state": state,
            "num_locations": num_locations,
            "plan": "free",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }

        result = self.client.table("organizations").insert(row).execute()
        logger.info(f"Created organization: {name} ({slug})")
        return result.data[0] if result.data else row

    # ------------------------------------------------------------------ #
    # Clinic Locations
    # ------------------------------------------------------------------ #

    async def create_clinic_location(
        self,
        org_id: str,
        name: str,
        slug: str,
        notification_email: str = "",
        twilio_number: str = "",
    ) -> Dict[str, Any]:
        """Create a new clinic location under an organization."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        now = datetime.now(timezone.utc).isoformat()
        row = {
            "org_id": org_id,
            "name": name,
            "slug": slug,
            "notification_email": notification_email,
            "twilio_number": twilio_number,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }

        result = self.client.table("clinic_locations").insert(row).execute()
        logger.info(f"Created location '{name}' for org {org_id}")
        return result.data[0] if result.data else row

    async def get_org_locations(self, org_id: str) -> List[Dict[str, Any]]:
        """Get all active locations for an organization."""
        if not self.client:
            return []

        result = (
            self.client.table("clinic_locations")
            .select("*")
            .eq("org_id", org_id)
            .eq("is_active", True)
            .execute()
        )
        return result.data or []

    async def update_clinic_location(
        self,
        location_id: str,
        org_id: str,
        updates: dict,
    ) -> Dict[str, Any]:
        """Update a clinic location's settings."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        # Whitelist columns that can be updated
        allowed = {
            "name", "address", "phone", "pincode", "notification_email",
            "business_hours", "whatsapp_number", "timezone", "specialty_key",
            "ring_delay_seconds",
        }
        filtered = {k: v for k, v in updates.items() if k in allowed}
        if not filtered:
            raise ValueError("No valid fields to update")

        filtered["updated_at"] = datetime.now(timezone.utc).isoformat()

        result = (
            self.client.table("clinic_locations")
            .update(filtered)
            .eq("id", location_id)
            .eq("org_id", org_id)
            .execute()
        )

        if not result.data:
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Location not found")

        logger.info(f"Updated location {location_id} with fields: {list(filtered.keys())}")
        return result.data[0]

    async def deactivate_clinic_location(self, location_id: str, org_id: str) -> bool:
        """Soft-delete a location (set is_active = false).
        Prevents deactivating the last active location in the org."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        # Count active locations for this org
        count_result = (
            self.client.table("clinic_locations")
            .select("id", count="exact")
            .eq("org_id", org_id)
            .eq("is_active", True)
            .execute()
        )
        active_count = count_result.count or 0

        if active_count <= 1:
            from fastapi import HTTPException
            raise HTTPException(
                status_code=400,
                detail="Cannot deactivate the last active location. Every organization must have at least one active location.",
            )

        self.client.table("clinic_locations").update({
            "is_active": False,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", location_id).eq("org_id", org_id).execute()

        logger.info(f"Deactivated location {location_id} in org {org_id}")
        return True

    # ------------------------------------------------------------------ #
    # Patient Inquiries
    # ------------------------------------------------------------------ #

    async def save_patient_inquiry(
        self,
        org_id: str,
        location_id: str,
        patient_data: Dict[str, Any],
        call_sid: Optional[str] = None,
        call_source: str = "twilio_voice",
        transcript: Optional[list] = None,
        preferred_language: str = "en",
        recording_url: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Insert a new patient inquiry row."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        now = datetime.now(timezone.utc).isoformat()
        row = {
            "org_id": org_id,
            "location_id": location_id,
            "first_name": patient_data.get("firstName", ""),
            "last_name": patient_data.get("lastName", ""),
            "email": patient_data.get("email", ""),
            "phone_number": patient_data.get("phoneNumber", ""),
            "insurance_provider": patient_data.get("insuranceProvider", ""),
            "reason_for_visit": patient_data.get("reasonForVisit", ""),
            "preferred_language": preferred_language,
            "status": "new",
            "call_source": call_source,
            "call_id": call_sid,
            "transcript": transcript,
            "recording_url": recording_url,
            "email_sent": False,
            "is_test": False,
            "created_at": now,
            "updated_at": now,
        }

        result = self.client.table("patient_inquiries").insert(row).execute()
        inquiry_id = result.data[0].get("id", "N/A") if result.data else "N/A"
        logger.info(f"[{location_id}] Saved patient inquiry {inquiry_id}")
        return result.data[0] if result.data else row

    # ------------------------------------------------------------------ #
    # Call Logs
    # ------------------------------------------------------------------ #

    async def save_call_log(
        self,
        org_id: str,
        location_id: str,
        call_sid: str,
        from_number: str,
        to_number: str,
        duration_seconds: float = 0,
        status: str = "completed",
        transcript: Optional[list] = None,
        patient_data_collected: bool = False,
        preferred_language: str = "en",
        recording_url: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Insert a call log row."""
        if not self.client:
            raise RuntimeError("Supabase client not initialised")

        now = datetime.now(timezone.utc).isoformat()
        row = {
            "org_id": org_id,
            "location_id": location_id,
            "call_sid": call_sid,
            "from_number": from_number,
            "to_number": to_number,
            "duration": int(duration_seconds),
            "status": status,
            "preferred_language": preferred_language,
            "patient_data_collected": patient_data_collected,
            "transcript": transcript,
            "recording_url": recording_url,
            "created_at": now,
        }

        result = self.client.table("call_logs").insert(row).execute()
        logger.info(f"[{location_id}] Saved call log {call_sid}")
        return result.data[0] if result.data else row

    async def update_call_quality_score(
        self, call_log_id: str, quality_score: dict
    ) -> None:
        """Update a call log row with the AI-generated quality score."""
        if not self.client:
            return
        try:
            self.client.table("call_logs").update(
                {"quality_score": quality_score}
            ).eq("id", call_log_id).execute()
            logger.info(f"Updated quality score for call log {call_log_id}")
        except Exception as e:
            logger.error(f"Failed to update quality score for {call_log_id}: {e}")

    # ------------------------------------------------------------------ #
    # Email Log
    # ------------------------------------------------------------------ #

    async def log_email_sent(
        self,
        org_id: str,
        location_id: str,
        inquiry_id: Optional[str],
        recipient_email: str,
        status: str = "sent",
        message_id: Optional[str] = None,
    ) -> None:
        """Record that an email notification was dispatched."""
        if not self.client:
            return

        row = {
            "org_id": org_id,
            "location_id": location_id,
            "inquiry_id": inquiry_id,
            "recipient_email": recipient_email,
            "status": status,
            "message_id": message_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

        try:
            self.client.table("email_logs").insert(row).execute()
        except Exception as e:
            logger.error(f"[{location_id}] Failed to log email: {e}")

    # ------------------------------------------------------------------ #
    # Update helpers
    # ------------------------------------------------------------------ #

    async def mark_email_sent(self, inquiry_id: str) -> None:
        """Mark a patient inquiry as having its notification email sent."""
        if not self.client:
            return
        try:
            self.client.table("patient_inquiries").update(
                {"email_sent": True, "updated_at": datetime.now(timezone.utc).isoformat()}
            ).eq("id", inquiry_id).execute()
        except Exception as e:
            logger.error(f"Failed to mark inquiry {inquiry_id} email_sent: {e}")

    async def update_call_status(
        self, call_sid: str, status: str, duration: int = 0, recording_url: Optional[str] = None
    ) -> None:
        """Update call log status from Twilio status callback."""
        if not self.client:
            return
        try:
            update_data = {"status": status, "duration": duration}
            if recording_url:
                update_data["recording_url"] = recording_url
            self.client.table("call_logs").update(update_data).eq("call_sid", call_sid).execute()
        except Exception as e:
            logger.error(f"Failed to update call {call_sid}: {e}")


# ------------------------------------------------------------------ #
# Singleton
# ------------------------------------------------------------------ #

_supabase_service: Optional[SupabaseService] = None


def get_supabase_service() -> SupabaseService:
    global _supabase_service
    if _supabase_service is None:
        _supabase_service = SupabaseService()
    return _supabase_service
