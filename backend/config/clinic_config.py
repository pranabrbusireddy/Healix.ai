"""
Location Configuration Module
Loads clinic location configuration from Supabase dynamically.
No hardcoded clinic references — all data comes from the database.
"""

import os
import logging
from typing import Dict, Optional
from pathlib import Path
from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# Load environment variables
backend_env = Path(__file__).resolve().parents[1] / '.env'
if backend_env.exists():
    load_dotenv(dotenv_path=backend_env)


class LocationConfig:
    """Configuration for a clinic location"""

    def __init__(
        self,
        location_id: str,
        org_id: str,
        name: str,
        org_name: str,
        twilio_number: Optional[str] = None,
        notification_email: Optional[str] = None,
        address: Optional[str] = None,
        phone: Optional[str] = None,
        ring_delay_seconds: int = 25,
        business_hours: Optional[Dict] = None,
        whatsapp_number: Optional[str] = None,
        timezone: str = "Asia/Kolkata",
        specialty_key: Optional[str] = None,
    ):
        self.location_id = location_id
        self.org_id = org_id
        self.name = name
        self.org_name = org_name
        self.twilio_number = twilio_number
        self.notification_email = notification_email
        self.address = address or ""
        self.phone = phone or ""
        self.ring_delay_seconds = ring_delay_seconds
        self.business_hours = business_hours
        self.whatsapp_number = whatsapp_number
        self.timezone = timezone
        self.specialty_key = specialty_key

    @property
    def display_name(self) -> str:
        return f"{self.org_name} — {self.name}"

    def to_dict(self) -> Dict:
        return {
            'location_id': self.location_id,
            'org_id': self.org_id,
            'name': self.name,
            'org_name': self.org_name,
            'display_name': self.display_name,
            'twilio_number': self.twilio_number,
            'notification_email': self.notification_email,
            'address': self.address,
            'phone': self.phone,
            'ring_delay_seconds': self.ring_delay_seconds,
            'business_hours': self.business_hours,
            'whatsapp_number': self.whatsapp_number,
            'timezone': self.timezone,
            'specialty_key': self.specialty_key,
        }


# ---------------------------------------------------------------------------
# Supabase-backed location loading
# ---------------------------------------------------------------------------

_supabase_client = None


def _get_client():
    """Lazy-init a Supabase client for config lookups."""
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client

    from supabase import create_client

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_KEY") or os.getenv("SUPABASE_ANON_KEY")

    if not url or not key:
        logger.warning("[LocationConfig] Supabase credentials not set")
        return None

    for key_name in ["SUPABASE_SERVICE_KEY", "SUPABASE_ANON_KEY"]:
        candidate = os.getenv(key_name)
        if not candidate:
            continue
        try:
            _supabase_client = create_client(url, candidate)
            logger.info(f"[LocationConfig] Supabase client initialized with {key_name}")
            return _supabase_client
        except Exception as e:
            logger.warning(f"[LocationConfig] Init with {key_name} failed: {e}")

    return None


def get_location(location_id: str) -> Optional[LocationConfig]:
    """
    Fetch a single clinic location by UUID from Supabase.
    Joins with organizations to get the org name.
    """
    client = _get_client()
    if not client:
        logger.error("[LocationConfig] No Supabase client — cannot look up location")
        return None

    try:
        result = (
            client.table('clinic_locations')
            .select('*, organizations(name)')
            .eq('id', location_id)
            .single()
            .execute()
        )
        row = result.data
        if not row:
            return None

        org_name = ""
        if row.get("organizations"):
            org_name = row["organizations"].get("name", "")

        return LocationConfig(
            location_id=row['id'],
            org_id=row['org_id'],
            name=row['name'],
            org_name=org_name,
            twilio_number=row.get('twilio_number') or "",
            notification_email=row.get('notification_email') or "",
            address=row.get('address') or "",
            phone=row.get('phone') or "",
            ring_delay_seconds=row.get('ring_delay_seconds', 25),
            business_hours=row.get('business_hours'),
            whatsapp_number=row.get('whatsapp_number'),
            timezone=row.get('timezone') or "Asia/Kolkata",
            specialty_key=row.get('specialty_key'),
        )
    except Exception as e:
        logger.error(f"[LocationConfig] Failed to load location {location_id}: {e}")
        return None


def get_location_by_twilio_number(twilio_number: str) -> Optional[LocationConfig]:
    """
    Look up a location by its Twilio phone number.
    Used by SMS webhook and incoming call identification.
    """
    client = _get_client()
    if not client:
        return None

    try:
        result = (
            client.table('clinic_locations')
            .select('*, organizations(name)')
            .eq('twilio_number', twilio_number)
            .limit(1)
            .execute()
        )
        if not result.data:
            return None

        row = result.data[0]
        org_name = ""
        if row.get("organizations"):
            org_name = row["organizations"].get("name", "")

        return LocationConfig(
            location_id=row['id'],
            org_id=row['org_id'],
            name=row['name'],
            org_name=org_name,
            twilio_number=row.get('twilio_number') or "",
            notification_email=row.get('notification_email') or "",
            address=row.get('address') or "",
            phone=row.get('phone') or "",
            ring_delay_seconds=row.get('ring_delay_seconds', 25),
            business_hours=row.get('business_hours'),
            whatsapp_number=row.get('whatsapp_number'),
            timezone=row.get('timezone') or "Asia/Kolkata",
            specialty_key=row.get('specialty_key'),
        )
    except Exception as e:
        logger.error(f"[LocationConfig] Failed to look up Twilio number {twilio_number}: {e}")
        return None


def get_location_by_agent_key(agent_key: str) -> Optional[LocationConfig]:
    """
    Look up a location by its agent_key.
    Used by Twilio webhook routes configured during provisioning.
    """
    client = _get_client()
    if not client:
        return None

    try:
        result = (
            client.table('clinic_locations')
            .select('*, organizations(name)')
            .eq('agent_key', agent_key)
            .eq('is_active', True)
            .limit(1)
            .execute()
        )
        if not result.data:
            return None

        row = result.data[0]
        org_name = ""
        if row.get("organizations"):
            org_name = row["organizations"].get("name", "")

        return LocationConfig(
            location_id=row['id'],
            org_id=row['org_id'],
            name=row['name'],
            org_name=org_name,
            twilio_number=row.get('twilio_number') or "",
            notification_email=row.get('notification_email') or "",
            address=row.get('address') or "",
            phone=row.get('phone') or "",
            ring_delay_seconds=row.get('ring_delay_seconds', 25),
            business_hours=row.get('business_hours'),
            whatsapp_number=row.get('whatsapp_number'),
            timezone=row.get('timezone') or "Asia/Kolkata",
            specialty_key=row.get('specialty_key'),
        )
    except Exception as e:
        logger.error(f"[LocationConfig] Failed to look up agent_key {agent_key}: {e}")
        return None


def get_locations_for_org(org_id: str) -> list[LocationConfig]:
    """Get all locations for an organization."""
    client = _get_client()
    if not client:
        return []

    try:
        result = (
            client.table('clinic_locations')
            .select('*, organizations(name)')
            .eq('org_id', org_id)
            .eq('is_active', True)
            .execute()
        )
        locations = []
        for row in result.data or []:
            org_name = ""
            if row.get("organizations"):
                org_name = row["organizations"].get("name", "")
            locations.append(LocationConfig(
                location_id=row['id'],
                org_id=row['org_id'],
                name=row['name'],
                org_name=org_name,
                twilio_number=row.get('twilio_number') or "",
                notification_email=row.get('notification_email') or "",
                address=row.get('address') or "",
                phone=row.get('phone') or "",
                ring_delay_seconds=row.get('ring_delay_seconds', 25),
                business_hours=row.get('business_hours'),
                whatsapp_number=row.get('whatsapp_number'),
                timezone=row.get('timezone') or "Asia/Kolkata",
                specialty_key=row.get('specialty_key'),
            ))
        return locations
    except Exception as e:
        logger.error(f"[LocationConfig] Failed to load locations for org {org_id}: {e}")
        return []


# ---------------------------------------------------------------------------
# Environment validation
# ---------------------------------------------------------------------------

REQUIRED_ENV_VARS = [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'SENDGRID_API_KEY',
    'SENDGRID_FROM_EMAIL',
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
]


def check_environment() -> Dict[str, bool]:
    """Check if all required environment variables are set"""
    return {var: bool(os.getenv(var)) for var in REQUIRED_ENV_VARS}


def get_missing_env_vars() -> list:
    """Get list of missing required environment variables"""
    return [var for var in REQUIRED_ENV_VARS if not os.getenv(var)]


__all__ = [
    'LocationConfig',
    'get_location',
    'get_location_by_agent_key',
    'get_location_by_twilio_number',
    'get_locations_for_org',
    'check_environment',
    'get_missing_env_vars',
]
