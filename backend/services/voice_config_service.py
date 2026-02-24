"""
Voice Configuration Service
Loads voice agent system instructions from Supabase.
Uses a parameterized multilingual template as fallback.
"""

import os
import logging
from pathlib import Path
from dotenv import load_dotenv

from supabase import create_client, Client

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Multilingual system instruction template (replaces hardcoded per-clinic scripts)
# ---------------------------------------------------------------------------

MULTILINGUAL_SYSTEM_INSTRUCTION_TEMPLATE = """You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

YOUR FIRST PRIORITY — LANGUAGE SELECTION (MANDATORY):
At the very start of every call, greet the caller and ask which language they prefer:
"Namaste! Welcome to {clinic_name}. Which language would you like to continue in?
English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, or Punjabi?"

Once the caller responds, SWITCH to their preferred language for the entire conversation.
If they speak a language not in the list, continue in English or Hindi.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

DATA TO COLLECT (in the caller's chosen language):
1. Full name (verify spelling)
2. Phone number
3. Email address (verify spelling)
4. Insurance provider (optional — many patients pay out-of-pocket)
5. Reason for visit

RULES:
- Be warm and professional
- Verify spelling for names and email
- DO NOT schedule appointments or discuss availability
- After collecting all info, confirm it back to the patient
- Keep the conversation natural and friendly

CLOSING: "Thank you! Our team will review your information and call you back within 24 hours. Is there anything else I can help with?"
"""


def _build_default_instruction(clinic_name: str, location_name: str = "") -> str:
    """Generate the default multilingual system instruction for a location."""
    location_suffix = f" — {location_name}" if location_name and location_name != clinic_name else ""
    return MULTILINGUAL_SYSTEM_INSTRUCTION_TEMPLATE.format(
        clinic_name=clinic_name,
        location_suffix=location_suffix,
    )


class VoiceConfigService:
    """Service for loading voice agent configurations from Supabase"""

    def __init__(self):
        backend_env = Path(__file__).resolve().parents[1] / '.env'
        if backend_env.exists():
            load_dotenv(dotenv_path=backend_env)

        self.db: Client = None

        url = os.getenv("SUPABASE_URL")
        if not url:
            print("[VoiceConfig] Warning: SUPABASE_URL not set")
            return

        for key_name in ["SUPABASE_SERVICE_KEY", "SUPABASE_ANON_KEY"]:
            candidate = os.getenv(key_name)
            if not candidate:
                continue
            try:
                self.db = create_client(url, candidate)
                print(f"[VoiceConfig] Supabase initialized with {key_name}")
                return
            except Exception as e:
                print(f"[VoiceConfig] Supabase init with {key_name} failed: {e}")

        print("[VoiceConfig] Warning: Could not initialize Supabase client")

    def get_voice_config(self, location_id: str, clinic_name: str = "", location_name: str = "") -> dict:
        """
        Load voice configuration for a specific location from Supabase.
        Falls back to the multilingual template if no DB row exists.

        Args:
            location_id: UUID of the clinic_locations row
            clinic_name: Organization name (used for template fallback)
            location_name: Location name (used for template fallback)

        Returns:
            dict with keys: systemInstruction, voiceName, clinicName
        """
        default_instruction = _build_default_instruction(
            clinic_name or "our clinic",
            location_name,
        )
        default_config = {
            'systemInstruction': default_instruction,
            'voiceName': 'Kore',
            'clinicName': clinic_name or location_name or 'Clinic',
        }

        if not self.db:
            print(f"[VoiceConfig] Using template config for {location_id} (no DB)")
            return default_config

        try:
            result = (
                self.db.table('voice_flow_configs')
                .select('*')
                .eq('location_id', location_id)
                .execute()
            )

            if result.data and len(result.data) > 0:
                config_data = result.data[0]
                print(f"[VoiceConfig] Loaded custom config for location {location_id} from Supabase")

                return {
                    'systemInstruction': config_data.get('system_instruction') or default_instruction,
                    'voiceName': config_data.get('voice_name') or 'Kore',
                    'clinicName': clinic_name or location_name or 'Clinic',
                    'supportedLanguages': config_data.get('supported_languages', ['en', 'hi']),
                    'updatedAt': config_data.get('updated_at'),
                }
            else:
                print(f"[VoiceConfig] No custom config for location {location_id}, using template")
                return default_config

        except Exception as e:
            print(f"[VoiceConfig] Error loading config for {location_id}: {e}")
            return default_config

    def save_voice_config(self, location_id: str, org_id: str, config: dict) -> bool:
        """
        Save voice configuration to Supabase.

        Args:
            location_id: UUID of the clinic_locations row
            org_id: UUID of the organizations row
            config: dict with systemInstruction, voiceName

        Returns:
            bool: True if successful
        """
        if not self.db:
            print("[VoiceConfig] Cannot save config — no database connection")
            return False

        try:
            row = {
                'location_id': location_id,
                'org_id': org_id,
                'system_instruction': config.get('systemInstruction', ''),
                'voice_name': config.get('voiceName', 'Kore'),
                'supported_languages': config.get('supportedLanguages', ['en', 'hi']),
            }

            self.db.table('voice_flow_configs').upsert(row, on_conflict='location_id').execute()
            print(f"[VoiceConfig] Saved config for location {location_id}")
            return True
        except Exception as e:
            print(f"[VoiceConfig] Error saving config for {location_id}: {e}")
            return False

    def get_configs_for_org(self, org_id: str) -> list:
        """
        Load all voice configurations for an organization.
        """
        if not self.db:
            return []

        try:
            result = (
                self.db.table('voice_flow_configs')
                .select('*')
                .eq('org_id', org_id)
                .execute()
            )
            return result.data or []
        except Exception as e:
            print(f"[VoiceConfig] Error loading configs for org {org_id}: {e}")
            return []


# Singleton instance
_voice_config_service = None


def get_voice_config_service() -> VoiceConfigService:
    """Get or create the singleton voice config service instance"""
    global _voice_config_service
    if _voice_config_service is None:
        _voice_config_service = VoiceConfigService()
    return _voice_config_service
