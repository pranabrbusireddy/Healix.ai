"""
Email Service
Sends clinic notifications and sign-up codes through any email provider (SMTP).
Set SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD and EMAIL_FROM.
"""

import html as html_mod
import logging
import os
import smtplib
import ssl
from datetime import datetime
from email.message import EmailMessage
from email.utils import make_msgid
from typing import Dict, Optional

logger = logging.getLogger(__name__)


class EmailService:
    """Sends email over an encrypted SMTP connection."""

    def __init__(self):
        self.host = os.getenv("SMTP_HOST", "").strip()
        self.port = int(os.getenv("SMTP_PORT") or 587)
        self.username = os.getenv("SMTP_USERNAME", "").strip()
        self.password = os.getenv("SMTP_PASSWORD", "")
        self.from_email = os.getenv("EMAIL_FROM", "").strip()

    @property
    def configured(self) -> bool:
        return bool(self.host and self.from_email)

    def _send(self, to_email: str, subject: str, html: str) -> Dict:
        if not self.configured:
            logger.warning("Email not sent: SMTP_HOST and EMAIL_FROM are not set")
            return {"success": False, "error": "Email service not configured"}
        try:
            message = EmailMessage()
            message["From"] = self.from_email
            message["To"] = to_email
            message["Subject"] = " ".join(subject.split())
            message["Message-ID"] = make_msgid()
            message.set_content("This message needs an email app that shows HTML.")
            message.add_alternative(html, subtype="html")

            context = ssl.create_default_context()
            if self.port == 465:
                server = smtplib.SMTP_SSL(self.host, self.port, timeout=15, context=context)
            else:
                server = smtplib.SMTP(self.host, self.port, timeout=15)
            with server:
                if self.port != 465:
                    server.starttls(context=context)
                if self.username:
                    server.login(self.username, self.password)
                server.send_message(message)
            return {"success": True, "message_id": message["Message-ID"]}
        except Exception as e:
            logger.error(f"Email failed: {e}")
            return {"success": False, "error": "Email could not be sent"}

    def send_patient_inquiry_notification(
        self,
        clinic_name: str,
        clinic_email: str,
        patient_data: Dict,
        call_metadata: Optional[Dict] = None,
        assistant_title: Optional[str] = None,
    ) -> Dict:
        """
        Send email notification to clinic about new patient inquiry

        Args:
            clinic_name: Name of the clinic
            clinic_email: Email address to send notification to
            patient_data: Patient information dictionary
            call_metadata: Optional call metadata (timestamp, duration, etc.)

        Returns:
            Dictionary with success status and message/error
        """
        subject = f"New Patient Inquiry - {patient_data.get('firstName', '')} {patient_data.get('lastName', '')}"
        return self._send(clinic_email, subject, self._build_inquiry_email_html(
            clinic_name=clinic_name,
            patient_data=patient_data,
            call_metadata=call_metadata,
            assistant_title=assistant_title,
        ))

    def _build_inquiry_email_html(
        self,
        clinic_name: str,
        patient_data: Dict,
        call_metadata: Optional[Dict] = None,
        assistant_title: Optional[str] = None,
    ) -> str:
        """
        Build HTML email content for patient inquiry notification

        Args:
            clinic_name: Name of the clinic
            patient_data: Patient information
            call_metadata: Call metadata

        Returns:
            HTML email content as string
        """
        # Extract patient data with safe defaults, HTML-escape to prevent XSS
        clinic_name = html_mod.escape(clinic_name)
        first_name = html_mod.escape(str(patient_data.get('firstName') or 'Unknown'))
        last_name = html_mod.escape(str(patient_data.get('lastName') or ''))
        phone = html_mod.escape(str(patient_data.get('phoneNumber') or 'Not provided'))
        email = html_mod.escape(str(patient_data.get('email') or 'Not provided'))
        insurance = html_mod.escape(str(patient_data.get('insuranceProvider') or 'Not provided'))
        reason = html_mod.escape(str(patient_data.get('reasonForVisit') or 'Not specified'))

        # Extract call metadata
        timestamp = call_metadata.get('timestamp', datetime.now().isoformat()) if call_metadata else datetime.now().isoformat()
        duration = call_metadata.get('duration', 0) if call_metadata else 0
        call_source = call_metadata.get('callSource', 'unknown') if call_metadata else 'unknown'
        preferred_language = call_metadata.get('preferredLanguage', 'en') if call_metadata else 'en'

        # Map language codes to display names
        language_names = {
            'en': 'English', 'hi': 'Hindi', 'ta': 'Tamil', 'te': 'Telugu',
            'ml': 'Malayalam', 'ur': 'Urdu', 'kn': 'Kannada', 'bn': 'Bengali',
            'mr': 'Marathi', 'gu': 'Gujarati', 'pa': 'Punjabi',
        }
        language_display = language_names.get(preferred_language, preferred_language)

        # Format timestamp
        try:
            dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            formatted_time = dt.strftime('%B %d, %Y at %I:%M %p')
        except (ValueError, TypeError):
            formatted_time = timestamp

        # Format duration
        if duration > 0:
            minutes = duration // 60
            seconds = duration % 60
            duration_str = f"{minutes}m {seconds}s" if minutes > 0 else f"{seconds}s"
        else:
            duration_str = "N/A"

        # Format call source
        source_display = {
            'phone': 'Phone Call',
            'portal_voice': 'Voice Agent (Web Portal)',
            'portal_chat': 'Chat Bot (Web Portal)',
            'portal_voice_test': 'Voice Agent Test',
            'portal_chat_test': 'Chat Bot Test'
        }.get(call_source, 'Unknown Source')

        # Build HTML
        html = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                body {{
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    line-height: 1.6;
                    color: #333;
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                    background-color: #f4f4f4;
                }}
                .container {{
                    background-color: white;
                    border-radius: 8px;
                    padding: 30px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                }}
                .header {{
                    background: linear-gradient(135deg, #06b6d4, #0891b2);
                    color: white;
                    padding: 20px;
                    border-radius: 8px 8px 0 0;
                    margin: -30px -30px 20px -30px;
                }}
                .header h1 {{
                    margin: 0;
                    font-size: 24px;
                }}
                .header p {{
                    margin: 5px 0 0 0;
                    opacity: 0.9;
                }}
                .section {{
                    margin: 20px 0;
                }}
                .section-title {{
                    font-size: 18px;
                    font-weight: 600;
                    color: #0891b2;
                    margin-bottom: 10px;
                    border-bottom: 2px solid #06b6d4;
                    padding-bottom: 5px;
                }}
                .info-row {{
                    display: flex;
                    padding: 10px 0;
                    border-bottom: 1px solid #eee;
                }}
                .info-label {{
                    font-weight: 600;
                    width: 150px;
                    color: #666;
                }}
                .info-value {{
                    flex: 1;
                    color: #333;
                }}
                .reason-box {{
                    background-color: #f0f9ff;
                    border-left: 4px solid #06b6d4;
                    padding: 15px;
                    border-radius: 4px;
                    margin: 15px 0;
                }}
                .footer {{
                    margin-top: 30px;
                    padding-top: 20px;
                    border-top: 2px solid #eee;
                    text-align: center;
                    color: #666;
                    font-size: 14px;
                }}
                .urgent-badge {{
                    background-color: #fef2f2;
                    color: #dc2626;
                    padding: 4px 12px;
                    border-radius: 12px;
                    font-size: 12px;
                    font-weight: 600;
                    display: inline-block;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>New Patient Inquiry</h1>
                    <p>{clinic_name}</p>
                </div>

                <div class="section">
                    <p><strong>A new patient inquiry has been collected by {assistant_title or "Maya, your AI clinic assistant"}.</strong></p>
                    <p>Call received: {formatted_time}</p>
                    {f'<p class="urgent-badge">⚠️ May require urgent attention</p>' if 'emergency' in reason.lower() or 'pain' in reason.lower() else ''}
                </div>

                <div class="section">
                    <div class="section-title">Patient Information</div>
                    <div class="info-row">
                        <div class="info-label">Name:</div>
                        <div class="info-value"><strong>{first_name} {last_name}</strong></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Phone:</div>
                        <div class="info-value"><a href="tel:{phone}">{phone}</a></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Email:</div>
                        <div class="info-value"><a href="mailto:{email}">{email}</a></div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Insurance:</div>
                        <div class="info-value">{insurance}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Language:</div>
                        <div class="info-value">{language_display}</div>
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">Reason for Visit</div>
                    <div class="reason-box">
                        {reason}
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">Call Details</div>
                    <div class="info-row">
                        <div class="info-label">Source:</div>
                        <div class="info-value">{source_display}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Duration:</div>
                        <div class="info-value">{duration_str}</div>
                    </div>
                    <div class="info-row">
                        <div class="info-label">Date/Time:</div>
                        <div class="info-value">{formatted_time}</div>
                    </div>
                </div>

                <div class="section" style="background-color: #f0f9ff; padding: 15px; border-radius: 8px; margin-top: 20px;">
                    <p style="margin: 0;"><strong>📞 Next Steps:</strong></p>
                    <p style="margin: 5px 0 0 0;">Please call {first_name} back within 24 hours at <a href="tel:{phone}">{phone}</a> to schedule their appointment.</p>
                </div>

                <div class="footer">
                    <p>This email was sent by {assistant_title or "Maya, your AI clinic assistant"}.</p>
                    <p style="font-size: 12px; color: #999;">
                        Powered by <a href="https://healix.ai" style="color: #06b6d4; text-decoration: none;">Healix.ai</a>
                    </p>
                </div>
            </div>
        </body>
        </html>
        """

        return html

    def send_verification_email(self, to_email: str, code: str) -> Dict:
        """Send a 6-digit OTP verification email."""
        return self._send(
            to_email, "Your Healix ClinicOS verification code", self._build_verification_email_html(code)
        )

    def _build_verification_email_html(self, code: str) -> str:
        """Build HTML email for OTP verification."""
        spaced_code = ' '.join(code)
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f4f4f4;">
            <div style="background-color: white; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="background: linear-gradient(135deg, #06b6d4, #0891b2); color: white; padding: 20px; border-radius: 8px 8px 0 0; margin: -30px -30px 20px -30px; text-align: center;">
                    <h1 style="margin: 0; font-size: 24px;">Verify Your Email</h1>
                    <p style="margin: 5px 0 0 0; opacity: 0.9;">Healix.ai</p>
                </div>

                <div style="text-align: center; margin: 30px 0;">
                    <p style="font-size: 16px; color: #666;">Enter this code to complete your registration:</p>
                    <div style="background-color: #f0f9ff; border: 2px solid #06b6d4; border-radius: 12px; padding: 20px 30px; display: inline-block; margin: 15px 0;">
                        <span style="font-size: 36px; font-weight: 700; letter-spacing: 12px; color: #0891b2; font-family: 'Courier New', monospace;">{spaced_code}</span>
                    </div>
                    <p style="font-size: 14px; color: #999; margin-top: 15px;">This code expires in <strong>15 minutes</strong>.</p>
                </div>

                <div style="background-color: #fefce8; border-left: 4px solid #f59e0b; padding: 12px 15px; border-radius: 4px; margin: 20px 0;">
                    <p style="margin: 0; font-size: 14px; color: #92400e;">If you did not create an account on Healix.ai, you can safely ignore this email.</p>
                </div>

                <div style="margin-top: 30px; padding-top: 20px; border-top: 2px solid #eee; text-align: center; color: #666; font-size: 14px;">
                    <p style="font-size: 12px; color: #999;">
                        Powered by <a href="https://healix.ai" style="color: #06b6d4; text-decoration: none;">Healix.ai</a>
                    </p>
                </div>
            </div>
        </body>
        </html>
        """


# Singleton instance
_email_service = None


def get_email_service() -> EmailService:
    """Get or create EmailService singleton instance"""
    global _email_service
    if _email_service is None:
        _email_service = EmailService()
    return _email_service
