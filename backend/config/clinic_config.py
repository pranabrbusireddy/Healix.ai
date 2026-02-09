"""
Clinic Configuration Module
Centralized configuration for both dental clinics
"""

import os
from typing import Dict, Optional

class ClinicConfig:
    """Configuration for a dental clinic"""

    def __init__(
        self,
        clinic_id: str,
        name: str,
        display_name: str,
        twilio_number: Optional[str] = None,
        notification_email: Optional[str] = None,
        address: Optional[str] = None,
        phone: Optional[str] = None,
        business_hours: Optional[Dict] = None
    ):
        self.clinic_id = clinic_id
        self.name = name
        self.display_name = display_name
        self.twilio_number = twilio_number or os.getenv(f'TWILIO_{clinic_id.upper()}_NUMBER')
        self.notification_email = notification_email or os.getenv(f'{clinic_id.upper()}_EMAIL')
        self.address = address or ""
        self.phone = phone or ""
        self.business_hours = business_hours or self._default_business_hours()

    @staticmethod
    def _default_business_hours() -> Dict:
        """Default business hours (9 AM - 5 PM weekdays)"""
        return {
            'monday': {'open': '9:00 AM', 'close': '5:00 PM'},
            'tuesday': {'open': '9:00 AM', 'close': '5:00 PM'},
            'wednesday': {'open': '9:00 AM', 'close': '5:00 PM'},
            'thursday': {'open': '9:00 AM', 'close': '5:00 PM'},
            'friday': {'open': '9:00 AM', 'close': '5:00 PM'},
            'saturday': {'open': 'Closed', 'close': 'Closed'},
            'sunday': {'open': 'Closed', 'close': 'Closed'}
        }

    def to_dict(self) -> Dict:
        """Convert to dictionary"""
        return {
            'clinic_id': self.clinic_id,
            'name': self.name,
            'display_name': self.display_name,
            'twilio_number': self.twilio_number,
            'notification_email': self.notification_email,
            'address': self.address,
            'phone': self.phone,
            'business_hours': self.business_hours
        }


# Clinic configurations
CLINICS = {
    'reddington': ClinicConfig(
        clinic_id='reddington',
        name='Reddington Dental',
        display_name='Reddington Dental',
        # Twilio and email loaded from environment variables
        address='',  # TODO: Add actual address
        phone=''     # TODO: Add actual phone
    ),
    'belle_mead': ClinicConfig(
        clinic_id='belle_mead',
        name='Belle Mead Dental',
        display_name='Belle Mead Dental',
        # Twilio and email loaded from environment variables
        address='',  # TODO: Add actual address
        phone=''     # TODO: Add actual phone
    )
}


def get_clinic(clinic_id: str) -> Optional[ClinicConfig]:
    """
    Get clinic configuration by ID

    Args:
        clinic_id: Clinic identifier ('reddington' or 'belle_mead')

    Returns:
        ClinicConfig object or None if not found
    """
    return CLINICS.get(clinic_id)


def get_all_clinics() -> Dict[str, ClinicConfig]:
    """Get all clinic configurations"""
    return CLINICS


def get_clinic_by_twilio_number(twilio_number: str) -> Optional[ClinicConfig]:
    """
    Get clinic configuration by Twilio phone number

    Args:
        twilio_number: Twilio phone number (e.g., +15551234567)

    Returns:
        ClinicConfig object or None if not found
    """
    for clinic in CLINICS.values():
        if clinic.twilio_number == twilio_number:
            return clinic
    return None


def validate_clinic_config() -> Dict[str, bool]:
    """
    Validate that all required clinic configurations are present

    Returns:
        Dictionary with validation results for each clinic
    """
    results = {}

    for clinic_id, clinic in CLINICS.items():
        results[clinic_id] = {
            'has_twilio_number': bool(clinic.twilio_number),
            'has_notification_email': bool(clinic.notification_email),
            'is_valid': bool(clinic.twilio_number and clinic.notification_email)
        }

    return results


# Environment variable requirements
REQUIRED_ENV_VARS = [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_REDDINGTON_NUMBER',
    'TWILIO_BELLE_MEAD_NUMBER',
    'SENDGRID_API_KEY',
    'SENDGRID_FROM_EMAIL',
    'REDDINGTON_EMAIL',
    'BELLE_MEAD_EMAIL'
]


def check_environment() -> Dict[str, bool]:
    """
    Check if all required environment variables are set

    Returns:
        Dictionary with status of each environment variable
    """
    return {var: bool(os.getenv(var)) for var in REQUIRED_ENV_VARS}


def get_missing_env_vars() -> list:
    """Get list of missing required environment variables"""
    return [var for var in REQUIRED_ENV_VARS if not os.getenv(var)]


# Export commonly used functions
__all__ = [
    'CLINICS',
    'get_clinic',
    'get_all_clinics',
    'get_clinic_by_twilio_number',
    'validate_clinic_config',
    'check_environment',
    'get_missing_env_vars'
]
