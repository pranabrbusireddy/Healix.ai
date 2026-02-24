"""
Twilio Number Provisioning Service

Handles automated phone number management for clinic onboarding:
- Search available numbers by country/region
- Purchase numbers from Twilio
- Configure webhooks on purchased numbers
- Manage a pre-purchased number pool
- Full provisioning flow for new clinic locations
"""

import os
import secrets
import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any

from twilio.rest import Client

logger = logging.getLogger(__name__)


class TwilioProvisioningService:
    """Manages Twilio phone number provisioning for clinic locations."""

    def __init__(self):
        account_sid = os.getenv("TWILIO_ACCOUNT_SID")
        auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        self.public_url = os.getenv("PUBLIC_URL", "")

        if not account_sid or not auth_token:
            logger.warning("Twilio credentials not configured — provisioning disabled")
            self.client = None
        else:
            self.client = Client(account_sid, auth_token)

        # Lazy import to avoid circular dependency
        self._supabase = None

    @property
    def supabase(self):
        if self._supabase is None:
            try:
                from backend.services.supabase_client import get_supabase_client
            except ImportError:
                from services.supabase_client import get_supabase_client
            self._supabase = get_supabase_client()
        return self._supabase

    # ------------------------------------------------------------------ #
    # Search & Purchase
    # ------------------------------------------------------------------ #

    def search_available_numbers(
        self,
        country: str = "US",
        area_code: Optional[str] = None,
        contains: Optional[str] = None,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Search for available phone numbers on Twilio."""
        if not self.client:
            raise RuntimeError("Twilio client not initialized")

        kwargs = {"limit": limit}
        if area_code:
            kwargs["area_code"] = area_code
        if contains:
            kwargs["contains"] = contains

        try:
            numbers = self.client.available_phone_numbers(country).local.list(**kwargs)
            return [
                {
                    "phoneNumber": n.phone_number,
                    "friendlyName": n.friendly_name,
                    "region": n.region,
                    "capabilities": {
                        "voice": n.capabilities.get("voice", False),
                        "sms": n.capabilities.get("SMS", False),
                    },
                }
                for n in numbers
            ]
        except Exception as e:
            logger.error(f"Error searching numbers: {e}")
            raise

    def purchase_number(self, phone_number: str) -> Dict[str, str]:
        """Purchase a phone number from Twilio. Returns the number SID."""
        if not self.client:
            raise RuntimeError("Twilio client not initialized")

        try:
            incoming = self.client.incoming_phone_numbers.create(
                phone_number=phone_number
            )
            logger.info(f"Purchased number {phone_number} → SID: {incoming.sid}")
            return {
                "sid": incoming.sid,
                "phoneNumber": incoming.phone_number,
                "friendlyName": incoming.friendly_name,
            }
        except Exception as e:
            logger.error(f"Error purchasing {phone_number}: {e}")
            raise

    def configure_webhook(self, number_sid: str, agent_key: str) -> bool:
        """Configure voice webhook URL on a Twilio number."""
        if not self.client:
            raise RuntimeError("Twilio client not initialized")

        if not self.public_url:
            raise RuntimeError("PUBLIC_URL not set — cannot configure webhook")

        voice_url = f"{self.public_url}/api/twilio/voice/k/{agent_key}"
        status_callback = f"{self.public_url}/api/twilio/status-callback"

        try:
            self.client.incoming_phone_numbers(number_sid).update(
                voice_url=voice_url,
                voice_method="POST",
                status_callback=status_callback,
                status_callback_method="POST",
            )
            logger.info(f"Configured webhook on {number_sid} → {voice_url}")
            return True
        except Exception as e:
            logger.error(f"Error configuring webhook on {number_sid}: {e}")
            raise

    def release_number(self, number_sid: str) -> bool:
        """Release a phone number back to Twilio."""
        if not self.client:
            raise RuntimeError("Twilio client not initialized")

        try:
            self.client.incoming_phone_numbers(number_sid).delete()
            logger.info(f"Released number {number_sid}")
            return True
        except Exception as e:
            logger.error(f"Error releasing {number_sid}: {e}")
            raise

    # ------------------------------------------------------------------ #
    # Number Pool Management
    # ------------------------------------------------------------------ #

    def add_to_pool(
        self,
        phone_number: str,
        twilio_sid: str,
        country_code: str = "US",
        region: str = "",
    ) -> Dict[str, Any]:
        """Add a purchased number to the pool."""
        if not self.supabase:
            raise RuntimeError("Supabase client not initialized")

        row = {
            "phone_number": phone_number,
            "twilio_sid": twilio_sid,
            "country_code": country_code,
            "region": region,
            "status": "available",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

        result = self.supabase.table("twilio_number_pool").insert(row).execute()
        return result.data[0] if result.data else row

    def get_pool_status(self) -> Dict[str, Any]:
        """Get number pool summary."""
        if not self.supabase:
            return {"available": 0, "assigned": 0, "total": 0}

        all_numbers = (
            self.supabase.table("twilio_number_pool")
            .select("id, status")
            .neq("status", "released")
            .execute()
        )

        numbers = all_numbers.data or []
        available = sum(1 for n in numbers if n["status"] == "available")
        assigned = sum(1 for n in numbers if n["status"] == "assigned")

        return {
            "available": available,
            "assigned": assigned,
            "total": len(numbers),
        }

    def get_pool_numbers(self) -> List[Dict[str, Any]]:
        """Get all numbers in the pool."""
        if not self.supabase:
            return []

        result = (
            self.supabase.table("twilio_number_pool")
            .select("*")
            .neq("status", "released")
            .order("created_at", desc=True)
            .execute()
        )
        return result.data or []

    def get_available_from_pool(self) -> Optional[Dict[str, Any]]:
        """Get the first available number from the pool."""
        if not self.supabase:
            return None

        result = (
            self.supabase.table("twilio_number_pool")
            .select("*")
            .eq("status", "available")
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    # ------------------------------------------------------------------ #
    # Full Provisioning Flow
    # ------------------------------------------------------------------ #

    def generate_agent_key(self) -> str:
        """Generate a unique 32-char hex agent key."""
        return secrets.token_hex(16)

    def provision_for_location(
        self,
        location_id: str,
        org_id: str,
        country: str = "US",
        admin_user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Full provisioning flow for a clinic location:
        1. Generate agent_key
        2. Pick number from pool (or search + purchase new one)
        3. Configure webhook on the number
        4. Update clinic_locations row
        5. Log onboarding event
        """
        if not self.supabase:
            raise RuntimeError("Supabase client not initialized")

        agent_key = self.generate_agent_key()
        now = datetime.now(timezone.utc).isoformat()

        # Update location to provisioning state
        self.supabase.table("clinic_locations").update({
            "agent_status": "provisioning",
            "agent_key": agent_key,
            "updated_at": now,
        }).eq("id", location_id).execute()

        try:
            # Try pool first
            pool_number = self.get_available_from_pool()

            if pool_number:
                phone_number = pool_number["phone_number"]
                twilio_sid = pool_number["twilio_sid"]

                # Mark pool number as assigned
                self.supabase.table("twilio_number_pool").update({
                    "status": "assigned",
                    "assigned_to_location": location_id,
                    "assigned_at": now,
                }).eq("id", pool_number["id"]).execute()

                logger.info(f"Assigned pool number {phone_number} to location {location_id}")
            else:
                # Search and purchase a new number
                available = self.search_available_numbers(country=country, limit=1)
                if not available:
                    raise RuntimeError(f"No numbers available in country {country}")

                purchased = self.purchase_number(available[0]["phoneNumber"])
                phone_number = purchased["phoneNumber"]
                twilio_sid = purchased["sid"]

                # Add to pool as assigned
                self.supabase.table("twilio_number_pool").insert({
                    "phone_number": phone_number,
                    "twilio_sid": twilio_sid,
                    "country_code": country,
                    "status": "assigned",
                    "assigned_to_location": location_id,
                    "assigned_at": now,
                    "created_at": now,
                }).execute()

                logger.info(f"Purchased and assigned {phone_number} to location {location_id}")

            # Configure webhook
            self.configure_webhook(twilio_sid, agent_key)

            # Update location with number + active status
            self.supabase.table("clinic_locations").update({
                "twilio_number": phone_number,
                "twilio_number_sid": twilio_sid,
                "webhook_configured": True,
                "agent_status": "active",
                "updated_at": now,
            }).eq("id", location_id).execute()

            # Log onboarding event
            self.supabase.table("onboarding_events").insert({
                "org_id": org_id,
                "location_id": location_id,
                "event_type": "number_provisioned",
                "performed_by": admin_user_id,
                "details": {
                    "phone_number": phone_number,
                    "twilio_sid": twilio_sid,
                    "agent_key": agent_key,
                    "source": "pool" if pool_number else "purchased",
                },
                "created_at": now,
            }).execute()

            return {
                "success": True,
                "phoneNumber": phone_number,
                "twilioSid": twilio_sid,
                "agentKey": agent_key,
                "agentStatus": "active",
            }

        except Exception as e:
            # Mark as error state
            self.supabase.table("clinic_locations").update({
                "agent_status": "error",
                "updated_at": now,
            }).eq("id", location_id).execute()

            logger.error(f"Provisioning failed for location {location_id}: {e}")
            raise

    # ------------------------------------------------------------------ #
    # Batch Operations
    # ------------------------------------------------------------------ #

    def purchase_numbers_to_pool(
        self,
        country: str = "US",
        quantity: int = 5,
        area_code: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Purchase multiple numbers and add them to the pool."""
        available = self.search_available_numbers(
            country=country, area_code=area_code, limit=quantity
        )

        purchased = []
        for num_info in available:
            try:
                result = self.purchase_number(num_info["phoneNumber"])
                pool_entry = self.add_to_pool(
                    phone_number=result["phoneNumber"],
                    twilio_sid=result["sid"],
                    country_code=country,
                    region=num_info.get("region", ""),
                )
                purchased.append(pool_entry)
            except Exception as e:
                logger.error(f"Failed to purchase {num_info['phoneNumber']}: {e}")

        return purchased


# ------------------------------------------------------------------ #
# Singleton
# ------------------------------------------------------------------ #

_provisioning_service: Optional[TwilioProvisioningService] = None


def get_provisioning_service() -> TwilioProvisioningService:
    global _provisioning_service
    if _provisioning_service is None:
        _provisioning_service = TwilioProvisioningService()
    return _provisioning_service
