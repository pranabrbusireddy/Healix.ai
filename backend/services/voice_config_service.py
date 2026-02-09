"""
Voice Configuration Service
Loads voice agent system instructions from Firestore
Allows dynamic updates without code deployment
"""

import os
from pathlib import Path
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore

# Default voice scripts (fallback if Firestore is unavailable)
DEFAULT_VOICE_SCRIPTS = {
    'reddington': {
        'systemInstruction': """You are MAYA, the voice assistant for Reddington Dental.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Reddington Dental. I see you called and we weren't able to answer. I'd love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (verify spelling: "Can you spell your last name for me?")
2. Phone number
3. Email address (verify spelling)
4. Insurance provider
5. Reason for visit

IMPORTANT RULES:
- Be warm and professional
- Verify spelling for names and email
- DO NOT schedule appointments
- DO NOT discuss appointment times
- DO NOT check availability
- After collecting all information, confirm what you heard back to the patient
- Keep the conversation natural and friendly

CLOSING: "Thank you! Our team will review your information and call you back within 24 hours to schedule your appointment. Is there anything else I can help you with?"
""",
        'voiceName': 'Kore',
        'clinicName': 'Reddington Dental'
    },
    'belle_mead': {
        'systemInstruction': """You are MAYA, the voice assistant for Belle Mead Dental.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Belle Mead Dental. I see you called and we weren't able to answer. I'd love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (verify spelling: "Can you spell your last name for me?")
2. Phone number
3. Email address (verify spelling)
4. Insurance provider
5. Reason for visit

IMPORTANT RULES:
- Be warm and professional
- Verify spelling for names and email
- DO NOT schedule appointments
- DO NOT discuss appointment times
- DO NOT check availability
- After collecting all information, confirm what you heard back to the patient
- Keep the conversation natural and friendly

CLOSING: "Thank you! Our team will review your information and call you back within 24 hours to schedule your appointment. Is there anything else I can help you with?"
""",
        'voiceName': 'Kore',
        'clinicName': 'Belle Mead Dental'
    }
}


class VoiceConfigService:
    """Service for loading voice agent configurations from Firestore"""

    def __init__(self):
        """Initialize Firebase connection"""
        # Load environment variables
        backend_env = Path(__file__).resolve().parents[1] / '.env'
        if backend_env.exists():
            load_dotenv(dotenv_path=backend_env)

        # Initialize Firebase if not already done
        try:
            if not firebase_admin._apps:
                cred_path = os.getenv('GOOGLE_APPLICATION_CREDENTIALS')
                if cred_path and Path(cred_path).exists():
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                    print("[VoiceConfig] Firebase initialized successfully")
                else:
                    print(f"[VoiceConfig] Warning: Firebase credentials not found at {cred_path}")

            self.db = firestore.client()
        except Exception as e:
            print(f"[VoiceConfig] Error initializing Firebase: {e}")
            self.db = None

    def get_voice_config(self, clinic_id: str) -> dict:
        """
        Load voice configuration for a specific clinic from Firestore.
        Falls back to default if Firestore is unavailable.

        Args:
            clinic_id: 'reddington' or 'belle_mead'

        Returns:
            dict with keys: systemInstruction, voiceName, clinicName
        """
        if not self.db:
            print(f"[VoiceConfig] Using default config for {clinic_id} (no DB)")
            return DEFAULT_VOICE_SCRIPTS.get(clinic_id, DEFAULT_VOICE_SCRIPTS['reddington'])

        try:
            # Load from Firestore
            doc_ref = self.db.collection('voice_flow_configs').document(clinic_id)
            doc = doc_ref.get()

            if doc.exists:
                config_data = doc.to_dict()
                print(f"[VoiceConfig] Loaded custom config for {clinic_id} from Firestore")

                # Return config with all required fields
                return {
                    'systemInstruction': config_data.get('systemInstruction', DEFAULT_VOICE_SCRIPTS[clinic_id]['systemInstruction']),
                    'voiceName': config_data.get('voiceName', DEFAULT_VOICE_SCRIPTS[clinic_id]['voiceName']),
                    'clinicName': config_data.get('clinicName', DEFAULT_VOICE_SCRIPTS[clinic_id]['clinicName']),
                    'updatedAt': config_data.get('updatedAt'),
                    'updatedBy': config_data.get('updatedBy')
                }
            else:
                print(f"[VoiceConfig] No custom config found for {clinic_id}, using default")
                return DEFAULT_VOICE_SCRIPTS.get(clinic_id, DEFAULT_VOICE_SCRIPTS['reddington'])

        except Exception as e:
            print(f"[VoiceConfig] Error loading config for {clinic_id}: {e}")
            return DEFAULT_VOICE_SCRIPTS.get(clinic_id, DEFAULT_VOICE_SCRIPTS['reddington'])

    def save_voice_config(self, clinic_id: str, config: dict) -> bool:
        """
        Save voice configuration to Firestore (for developer admin use).

        Args:
            clinic_id: 'reddington' or 'belle_mead'
            config: dict with systemInstruction, voiceName, clinicName

        Returns:
            bool: True if successful, False otherwise
        """
        if not self.db:
            print("[VoiceConfig] Cannot save config - no database connection")
            return False

        try:
            doc_ref = self.db.collection('voice_flow_configs').document(clinic_id)
            doc_ref.set(config)
            print(f"[VoiceConfig] Saved config for {clinic_id}")
            return True
        except Exception as e:
            print(f"[VoiceConfig] Error saving config for {clinic_id}: {e}")
            return False

    def get_all_configs(self) -> dict:
        """
        Load all voice configurations.

        Returns:
            dict: { 'reddington': {...}, 'belle_mead': {...} }
        """
        return {
            'reddington': self.get_voice_config('reddington'),
            'belle_mead': self.get_voice_config('belle_mead')
        }


# Singleton instance
_voice_config_service = None

def get_voice_config_service() -> VoiceConfigService:
    """Get or create the singleton voice config service instance"""
    global _voice_config_service
    if _voice_config_service is None:
        _voice_config_service = VoiceConfigService()
    return _voice_config_service
