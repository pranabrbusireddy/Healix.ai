"""
Prescription Service
Handles prescription CRUD operations and A5 PDF generation using reportlab.
"""

import io
import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple

from reportlab.lib.pagesizes import A5
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdf_canvas

from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)

# A5 dimensions in points
A5_WIDTH, A5_HEIGHT = A5
MARGIN = 12 * mm
CONTENT_WIDTH = A5_WIDTH - 2 * MARGIN


class PrescriptionService:
    """Prescription CRUD and PDF generation."""

    def __init__(self):
        pass

    def _get_db(self):
        db = get_supabase_service()
        if not db or not db.client:
            raise RuntimeError("Database unavailable")
        return db

    # ------------------------------------------------------------------ #
    # CRUD
    # ------------------------------------------------------------------ #

    async def create_prescription(self, data: dict, user_id: str) -> dict:
        """Create a new prescription record."""
        db = self._get_db()
        now = datetime.now(timezone.utc).isoformat()

        row = {
            "org_id": data["orgId"],
            "location_id": data["locationId"],
            "inquiry_id": data.get("inquiryId"),
            "created_by": user_id,
            "doctor_name": data["doctorName"],
            "doctor_registration_no": data.get("doctorRegistrationNo"),
            "doctor_qualification": data.get("doctorQualification"),
            "patient_name": data["patientName"],
            "patient_age": data.get("patientAge"),
            "patient_gender": data.get("patientGender"),
            "patient_phone": data.get("patientPhone"),
            "diagnosis": data.get("diagnosis"),
            "chief_complaint": data.get("chiefComplaint"),
            "diagnosis_code": data.get("diagnosisCode"),
            "medications": data.get("medications", []),
            "notes": data.get("notes"),
            "follow_up_date": data.get("followUpDate"),
            "status": data.get("status", "draft"),
            "created_at": now,
            "updated_at": now,
        }

        result = db.client.table("prescriptions").insert(row).execute()
        if not result.data:
            raise RuntimeError("Failed to create prescription")
        logger.info(f"Created prescription {result.data[0]['id']}")
        return result.data[0]

    async def get_prescription(self, prescription_id: str, org_id: str) -> dict:
        """Get a single prescription, verifying org access."""
        db = self._get_db()
        result = (
            db.client.table("prescriptions")
            .select("*")
            .eq("id", prescription_id)
            .single()
            .execute()
        )
        if not result.data:
            return None
        if result.data["org_id"] != org_id:
            return None
        return result.data

    async def update_prescription(
        self, prescription_id: str, org_id: str, updates: dict
    ) -> dict:
        """Update a prescription (draft only). Returns updated row."""
        db = self._get_db()

        # Fetch current record
        current = await self.get_prescription(prescription_id, org_id)
        if not current:
            return None
        if current["status"] != "draft":
            raise ValueError("Only draft prescriptions can be edited")

        # Whitelist fields
        field_map = {
            "doctorName": "doctor_name",
            "doctorRegistrationNo": "doctor_registration_no",
            "doctorQualification": "doctor_qualification",
            "patientName": "patient_name",
            "patientAge": "patient_age",
            "patientGender": "patient_gender",
            "patientPhone": "patient_phone",
            "diagnosis": "diagnosis",
            "chiefComplaint": "chief_complaint",
            "diagnosisCode": "diagnosis_code",
            "medications": "medications",
            "notes": "notes",
            "followUpDate": "follow_up_date",
            "status": "status",
        }

        db_updates = {}
        for camel, snake in field_map.items():
            if camel in updates:
                db_updates[snake] = updates[camel]

        if not db_updates:
            return current

        db_updates["updated_at"] = datetime.now(timezone.utc).isoformat()

        result = (
            db.client.table("prescriptions")
            .update(db_updates)
            .eq("id", prescription_id)
            .eq("org_id", org_id)
            .execute()
        )
        return result.data[0] if result.data else current

    async def list_prescriptions(
        self, location_id: str, limit: int = 20, offset: int = 0
    ) -> Tuple[List[dict], int]:
        """List prescriptions for a location with pagination."""
        db = self._get_db()

        result = (
            db.client.table("prescriptions")
            .select("*", count="exact")
            .eq("location_id", location_id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or [], result.count or 0

    async def get_specialty_templates(self, specialty_key: str) -> Optional[dict]:
        """Get prescription templates and diagnosis codes for a specialty."""
        db = self._get_db()

        result = (
            db.client.table("specialty_configs")
            .select(
                "display_name, prescription_templates, diagnosis_codes, chief_complaints"
            )
            .eq("specialty_key", specialty_key)
            .single()
            .execute()
        )
        if not result.data:
            return None

        row = result.data
        return {
            "specialtyName": row["display_name"],
            "prescriptionTemplates": row.get("prescription_templates") or [],
            "diagnosisCodes": row.get("diagnosis_codes") or [],
            "chiefComplaints": row.get("chief_complaints") or [],
        }

    # ------------------------------------------------------------------ #
    # PDF Generation
    # ------------------------------------------------------------------ #

    def generate_pdf(
        self, prescription: dict, clinic_name: str, clinic_address: str
    ) -> bytes:
        """Generate an A5 prescription PDF. Returns raw bytes."""
        buf = io.BytesIO()
        c = pdf_canvas.Canvas(buf, pagesize=A5)
        y = A5_HEIGHT - MARGIN

        # --- Helper functions ---
        def draw_line(y_pos, color=(0.8, 0.8, 0.8)):
            c.setStrokeColorRGB(*color)
            c.setLineWidth(0.5)
            c.line(MARGIN, y_pos, A5_WIDTH - MARGIN, y_pos)

        def draw_text(text, x, y_pos, font="Helvetica", size=9, max_width=None):
            c.setFont(font, size)
            c.setFillColorRGB(0.1, 0.1, 0.1)
            if max_width:
                # Truncate if too long
                while c.stringWidth(text, font, size) > max_width and len(text) > 3:
                    text = text[:-4] + "..."
            c.drawString(x, y_pos, text)

        def draw_text_right(text, y_pos, font="Helvetica", size=9):
            c.setFont(font, size)
            c.setFillColorRGB(0.1, 0.1, 0.1)
            c.drawRightString(A5_WIDTH - MARGIN, y_pos, text)

        def draw_centered(text, y_pos, font="Helvetica-Bold", size=12):
            c.setFont(font, size)
            c.setFillColorRGB(0.1, 0.1, 0.1)
            c.drawCentredString(A5_WIDTH / 2, y_pos, text)

        def check_page_break(y_pos, needed=30):
            if y_pos < MARGIN + needed:
                c.showPage()
                return A5_HEIGHT - MARGIN
            return y_pos

        # --- Clinic Header ---
        draw_centered(clinic_name, y, "Helvetica-Bold", 13)
        y -= 14
        if clinic_address:
            # Split long addresses across lines
            addr_lines = [clinic_address[i:i+60] for i in range(0, len(clinic_address), 60)]
            for line in addr_lines[:2]:
                draw_centered(line.strip(), y, "Helvetica", 8)
                y -= 10

        y -= 4
        draw_line(y)
        y -= 14

        # --- Doctor Info ---
        doctor_name = prescription.get("doctor_name", "")
        reg_no = prescription.get("doctor_registration_no", "")
        qualification = prescription.get("doctor_qualification", "")

        draw_text(doctor_name, MARGIN, y, "Helvetica-Bold", 10)
        if reg_no:
            draw_text_right(f"Reg: {reg_no}", y, "Helvetica", 8)
        y -= 12
        if qualification:
            draw_text(qualification, MARGIN, y, "Helvetica", 8)
            y -= 12

        y -= 2
        draw_line(y, (0.4, 0.4, 0.4))
        y -= 14

        # --- Patient Info ---
        patient_name = prescription.get("patient_name", "")
        age = prescription.get("patient_age", "")
        gender = prescription.get("patient_gender", "")
        phone = prescription.get("patient_phone", "")
        age_gender = "/".join(filter(None, [age, gender]))

        draw_text(f"Patient: {patient_name}", MARGIN, y, "Helvetica-Bold", 9)
        if age_gender:
            draw_text_right(age_gender, y, "Helvetica", 9)
        y -= 12

        created = prescription.get("created_at", "")
        date_str = ""
        if created:
            try:
                dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
                date_str = dt.strftime("%d/%m/%Y")
            except Exception:
                date_str = str(created)[:10]

        if phone:
            draw_text(f"Phone: {phone}", MARGIN, y, "Helvetica", 8)
        if date_str:
            draw_text_right(f"Date: {date_str}", y, "Helvetica", 8)
        y -= 10

        y -= 2
        draw_line(y)
        y -= 14

        # --- Chief Complaint & Diagnosis ---
        chief = prescription.get("chief_complaint", "")
        diagnosis = prescription.get("diagnosis", "")
        diag_code = prescription.get("diagnosis_code", "")

        if chief:
            draw_text(f"Chief Complaint: {chief}", MARGIN, y, "Helvetica", 9,
                       max_width=CONTENT_WIDTH)
            y -= 12

        if diagnosis:
            diag_text = f"Diagnosis: {diagnosis}"
            if diag_code:
                diag_text += f" ({diag_code})"
            draw_text(diag_text, MARGIN, y, "Helvetica", 9, max_width=CONTENT_WIDTH)
            y -= 12

        if chief or diagnosis:
            y -= 2
            draw_line(y)
            y -= 14

        # --- Rx Symbol ---
        c.setFont("Helvetica-Bold", 18)
        c.setFillColorRGB(0.2, 0.2, 0.2)
        c.drawString(MARGIN, y, "Rx")
        y -= 18

        # --- Medications ---
        medications = prescription.get("medications", [])
        for i, med in enumerate(medications):
            y = check_page_break(y, 40)

            name = med.get("name", "Unknown")
            dosage = med.get("dosage", "")
            frequency = med.get("frequency", "")
            duration = med.get("duration", "")
            instructions = med.get("instructions", "")

            # Medication name (bold, numbered)
            draw_text(f"{i + 1}. {name}", MARGIN + 4, y, "Helvetica-Bold", 9)
            y -= 12

            # Dosage line
            details = " | ".join(filter(None, [dosage, frequency, duration]))
            if details:
                draw_text(details, MARGIN + 14, y, "Helvetica", 8)
                y -= 11

            # Instructions
            if instructions:
                draw_text(
                    f"Instructions: {instructions}",
                    MARGIN + 14, y, "Helvetica-Oblique", 7.5,
                    max_width=CONTENT_WIDTH - 14,
                )
                y -= 11

            y -= 4  # spacing between medications

        # --- Notes & Follow-up ---
        notes = prescription.get("notes", "")
        follow_up = prescription.get("follow_up_date")

        if notes or follow_up:
            y = check_page_break(y, 30)
            y -= 2
            draw_line(y)
            y -= 14

            if notes:
                draw_text(f"Notes: {notes}", MARGIN, y, "Helvetica", 8,
                           max_width=CONTENT_WIDTH)
                y -= 12

            if follow_up:
                try:
                    fu_dt = datetime.fromisoformat(str(follow_up))
                    fu_str = fu_dt.strftime("%d %b %Y")
                except Exception:
                    fu_str = str(follow_up)
                draw_text(f"Follow-up: {fu_str}", MARGIN, y, "Helvetica", 8)
                y -= 12

        # --- Signature Area ---
        y = check_page_break(y, 50)
        y -= 20
        draw_line(y)
        y -= 30

        # Right-aligned signature block
        sig_x = A5_WIDTH - MARGIN - 120
        c.setFont("Helvetica", 8)
        c.setFillColorRGB(0.4, 0.4, 0.4)
        c.drawString(sig_x, y + 16, "Doctor Signature")
        c.setFont("Helvetica-Bold", 9)
        c.setFillColorRGB(0.1, 0.1, 0.1)
        c.drawString(sig_x, y + 4, doctor_name)
        if reg_no:
            c.setFont("Helvetica", 7.5)
            c.drawString(sig_x, y - 6, f"Reg: {reg_no}")

        c.save()
        buf.seek(0)
        return buf.read()


# ------------------------------------------------------------------ #
# Singleton
# ------------------------------------------------------------------ #

_instance: Optional[PrescriptionService] = None


def get_prescription_service() -> PrescriptionService:
    global _instance
    if _instance is None:
        _instance = PrescriptionService()
    return _instance
