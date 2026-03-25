"""
WhatsApp Service
Sends WhatsApp messages via Twilio's WhatsApp Business API.
Reuses the existing TwilioService client — WhatsApp uses the same
client.messages.create() API with 'whatsapp:' prefixed numbers.
"""

import json
import logging
import os
import time
import hmac
import hashlib
import base64
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from services.twilio_service import get_twilio_service
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)

# India utility template rate (USD) — default for cost estimation
INDIA_UTILITY_RATE = 0.0042


class WhatsAppService:
    """WhatsApp messaging via Twilio's WhatsApp Business API."""

    def __init__(self):
        self._twilio = None

    @property
    def twilio(self):
        if self._twilio is None:
            self._twilio = get_twilio_service()
        return self._twilio

    def _get_db(self):
        db = get_supabase_service()
        if not db or not db.client:
            raise RuntimeError("Database unavailable")
        return db

    @staticmethod
    def _wa(number: str) -> str:
        """Ensure number has whatsapp: prefix."""
        number = number.strip()
        if not number.startswith("whatsapp:"):
            return f"whatsapp:{number}"
        return number

    @staticmethod
    def _strip_wa(number: str) -> str:
        """Remove whatsapp: prefix."""
        return number.replace("whatsapp:", "").strip()

    # ------------------------------------------------------------------ #
    # Core send methods
    # ------------------------------------------------------------------ #

    def send_text_message(
        self, to_phone: str, from_whatsapp: str, body: str
    ) -> dict:
        """
        Send a freeform text WhatsApp message.
        Only works inside a 24-hour user-initiated conversation window.
        """
        client = self.twilio.client
        if not client:
            return {"success": False, "error": "Twilio not configured"}

        try:
            msg = client.messages.create(
                body=body,
                from_=self._wa(from_whatsapp),
                to=self._wa(to_phone),
            )
            logger.info(f"WhatsApp text sent: {msg.sid} → {to_phone}")
            return {"success": True, "message_sid": msg.sid}
        except Exception as e:
            logger.error(f"WhatsApp text send failed: {e}")
            return {"success": False, "error": str(e)}

    def send_template_message(
        self,
        to_phone: str,
        from_whatsapp: str,
        content_sid: str,
        content_variables: dict,
    ) -> dict:
        """
        Send a pre-approved WhatsApp template message.
        Works outside the 24-hour window.
        """
        client = self.twilio.client
        if not client:
            return {"success": False, "error": "Twilio not configured"}

        try:
            msg = client.messages.create(
                from_=self._wa(from_whatsapp),
                to=self._wa(to_phone),
                content_sid=content_sid,
                content_variables=json.dumps(content_variables),
            )
            logger.info(f"WhatsApp template sent: {msg.sid} → {to_phone}")
            return {"success": True, "message_sid": msg.sid}
        except Exception as e:
            logger.error(f"WhatsApp template send failed: {e}")
            return {"success": False, "error": str(e)}

    def send_media_message(
        self,
        to_phone: str,
        from_whatsapp: str,
        body: str,
        media_url: str,
    ) -> dict:
        """
        Send a WhatsApp message with a media attachment (PDF, image).
        """
        client = self.twilio.client
        if not client:
            return {"success": False, "error": "Twilio not configured"}

        try:
            msg = client.messages.create(
                body=body,
                from_=self._wa(from_whatsapp),
                to=self._wa(to_phone),
                media_url=[media_url],
            )
            logger.info(f"WhatsApp media sent: {msg.sid} → {to_phone}")
            return {"success": True, "message_sid": msg.sid}
        except Exception as e:
            logger.error(f"WhatsApp media send failed: {e}")
            return {"success": False, "error": str(e)}

    # ------------------------------------------------------------------ #
    # Prescription PDF delivery
    # ------------------------------------------------------------------ #

    async def send_prescription_pdf(
        self, prescription_id: str, org_id: str
    ) -> dict:
        """
        Generate a prescription PDF and send it via WhatsApp.
        1. Fetch prescription
        2. Validate patient_phone and location whatsapp_number
        3. Generate signed public PDF URL
        4. Send media message
        5. Update prescription whatsapp fields
        6. Log to whatsapp_logs
        """
        db = self._get_db()

        # 1. Fetch prescription
        result = (
            db.client.table("prescriptions")
            .select("*")
            .eq("id", prescription_id)
            .single()
            .execute()
        )
        rx = result.data
        if not rx:
            return {"success": False, "error": "Prescription not found"}
        if rx["org_id"] != org_id:
            return {"success": False, "error": "Access denied"}

        patient_phone = rx.get("patient_phone")
        if not patient_phone:
            return {"success": False, "error": "No patient phone number on prescription"}

        # 2. Get location's whatsapp_number
        loc_result = (
            db.client.table("clinic_locations")
            .select("whatsapp_number, name, address, phone")
            .eq("id", rx["location_id"])
            .single()
            .execute()
        )
        loc = loc_result.data or {}
        from_wa = loc.get("whatsapp_number")
        if not from_wa:
            return {"success": False, "error": "No WhatsApp number configured for this location"}

        # 3. Get clinic name for the PDF + message body
        org_result = (
            db.client.table("organizations")
            .select("name")
            .eq("id", rx["org_id"])
            .single()
            .execute()
        )
        clinic_name = org_result.data["name"] if org_result.data else "Clinic"

        # 4. Generate signed public PDF URL
        token = self._generate_pdf_token(prescription_id)
        public_url = os.getenv("PUBLIC_URL", "http://localhost:8000").rstrip("/")
        pdf_url = f"{public_url}/api/prescriptions/{prescription_id}/pdf/public?token={token}"

        # 5. Build message body
        doctor_name = rx.get("doctor_name", "your doctor")
        patient_name = rx.get("patient_name", "")
        follow_up = rx.get("follow_up_date")

        body_parts = [f"Hi {patient_name}, here is your prescription from {clinic_name}."]
        body_parts.append(f"Prescribed by: {doctor_name}")
        if follow_up:
            body_parts.append(f"Follow-up: {follow_up}")
        body_parts.append("Please take medications as directed.")
        body = "\n".join(body_parts)

        # 6. Send
        send_result = self.send_media_message(
            to_phone=patient_phone,
            from_whatsapp=from_wa,
            body=body,
            media_url=pdf_url,
        )

        if not send_result.get("success"):
            # Log failure
            await self.log_message(
                org_id=rx["org_id"],
                location_id=rx["location_id"],
                direction="outbound",
                message_type="prescription_pdf",
                to_number=patient_phone,
                from_number=from_wa,
                body=body,
                media_url=pdf_url,
                message_sid=None,
                status="failed",
                estimated_cost=0,
                prescription_id=prescription_id,
                error_message=send_result.get("error"),
            )
            return send_result

        message_sid = send_result["message_sid"]
        now = datetime.now(timezone.utc).isoformat()

        # 7. Update prescription
        try:
            db.client.table("prescriptions").update({
                "whatsapp_sent": True,
                "whatsapp_sent_at": now,
                "whatsapp_message_sid": message_sid,
                "status": "sent" if rx.get("status") == "finalized" else rx.get("status"),
                "updated_at": now,
            }).eq("id", prescription_id).execute()
        except Exception as e:
            logger.error(f"Failed to update prescription whatsapp fields: {e}")

        # 8. Log
        cost = self.estimate_cost("prescription_pdf", "outbound")
        await self.log_message(
            org_id=rx["org_id"],
            location_id=rx["location_id"],
            direction="outbound",
            message_type="prescription_pdf",
            to_number=patient_phone,
            from_number=from_wa,
            body=body,
            media_url=pdf_url,
            message_sid=message_sid,
            status="queued",
            estimated_cost=cost,
            prescription_id=prescription_id,
        )

        return {
            "success": True,
            "message_sid": message_sid,
            "estimated_cost": cost,
        }

    # ------------------------------------------------------------------ #
    # Signed PDF token
    # ------------------------------------------------------------------ #

    @staticmethod
    def _generate_pdf_token(prescription_id: str, ttl_seconds: int = 300) -> str:
        """
        Generate a short-lived HMAC token for public PDF access.
        Format: {expiry_ts}.{hmac_hex}
        """
        secret = os.getenv("SUPABASE_ANON_KEY", "healix-pdf-secret")
        expiry = int(time.time()) + ttl_seconds
        payload = f"{prescription_id}:{expiry}"
        sig = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()
        return f"{expiry}.{sig}"

    @staticmethod
    def verify_pdf_token(prescription_id: str, token: str) -> bool:
        """Verify a signed PDF token. Returns True if valid and not expired."""
        try:
            parts = token.split(".", 1)
            if len(parts) != 2:
                return False
            expiry_str, sig = parts
            expiry = int(expiry_str)
            if time.time() > expiry:
                return False
            secret = os.getenv("SUPABASE_ANON_KEY", "healix-pdf-secret")
            payload = f"{prescription_id}:{expiry}"
            expected = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()
            return hmac.compare_digest(sig, expected)
        except Exception:
            return False

    # ------------------------------------------------------------------ #
    # Logging
    # ------------------------------------------------------------------ #

    async def log_message(
        self,
        org_id: str,
        location_id: str,
        direction: str,
        message_type: str,
        to_number: str,
        from_number: str,
        body: Optional[str] = None,
        media_url: Optional[str] = None,
        message_sid: Optional[str] = None,
        status: str = "queued",
        estimated_cost: float = 0,
        inquiry_id: Optional[str] = None,
        prescription_id: Optional[str] = None,
        error_code: Optional[str] = None,
        error_message: Optional[str] = None,
    ) -> None:
        """Insert a row into whatsapp_logs."""
        try:
            db = self._get_db()
            row = {
                "org_id": org_id,
                "location_id": location_id,
                "direction": direction,
                "message_type": message_type,
                "to_number": to_number,
                "from_number": from_number,
                "body": body,
                "media_url": media_url,
                "message_sid": message_sid,
                "status": status,
                "estimated_cost": estimated_cost,
                "error_code": error_code,
                "error_message": error_message,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            if inquiry_id:
                row["inquiry_id"] = inquiry_id
            if prescription_id:
                row["prescription_id"] = prescription_id

            db.client.table("whatsapp_logs").insert(row).execute()
        except Exception as e:
            logger.error(f"Failed to log WhatsApp message: {e}")

    async def update_message_status(
        self,
        message_sid: str,
        status: str,
        error_code: Optional[str] = None,
        error_message: Optional[str] = None,
    ) -> None:
        """Update status of an existing whatsapp_logs row by message_sid."""
        try:
            db = self._get_db()
            updates = {
                "status": status,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            if error_code:
                updates["error_code"] = error_code
            if error_message:
                updates["error_message"] = error_message

            db.client.table("whatsapp_logs").update(updates).eq(
                "message_sid", message_sid
            ).execute()
            logger.info(f"WhatsApp status updated: {message_sid} → {status}")
        except Exception as e:
            logger.error(f"Failed to update WhatsApp message status: {e}")

    # ------------------------------------------------------------------ #
    # Query
    # ------------------------------------------------------------------ #

    async def get_logs(
        self, location_id: str, limit: int = 50, offset: int = 0
    ) -> Tuple[List[dict], int]:
        """Paginated whatsapp_logs for a location."""
        db = self._get_db()
        result = (
            db.client.table("whatsapp_logs")
            .select("*", count="exact")
            .eq("location_id", location_id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or [], result.count or 0

    # ------------------------------------------------------------------ #
    # Cost estimation
    # ------------------------------------------------------------------ #

    @staticmethod
    def estimate_cost(message_type: str, direction: str) -> float:
        """
        Estimate per-message cost in USD.
        India utility rate used as default.
        - Inbound (patient-initiated): always free
        - Template / prescription_pdf (business-initiated): ~$0.0042
        - Freeform text inside 24h window: free
        """
        if direction == "inbound":
            return 0.0
        if message_type in ("template", "prescription_pdf"):
            return INDIA_UTILITY_RATE
        return 0.0


# ------------------------------------------------------------------ #
# Singleton
# ------------------------------------------------------------------ #

_instance: Optional[WhatsAppService] = None


def get_whatsapp_service() -> WhatsAppService:
    global _instance
    if _instance is None:
        _instance = WhatsAppService()
    return _instance
