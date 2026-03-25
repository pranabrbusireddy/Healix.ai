"""
Twilio Integration Service
Handles incoming calls and voice streaming
Implements 5-ring delay before activating voice agent
"""

import os
from twilio.rest import Client
from twilio.twiml.voice_response import VoiceResponse, Connect, Stream, Pause
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class TwilioService:
    """Service for Twilio phone integration"""

    def __init__(self):
        """Initialize Twilio client"""
        account_sid = os.getenv('TWILIO_ACCOUNT_SID')
        auth_token = os.getenv('TWILIO_AUTH_TOKEN')

        if not account_sid or not auth_token:
            logger.warning('Twilio credentials not found in environment')
            self.client = None
        else:
            self.client = Client(account_sid, auth_token)

    def generate_twiml_with_delay(
        self,
        clinic_id: str,
        websocket_url: str,
        delay_seconds: int = 25
    ) -> str:
        """
        Generate TwiML response with delay before voice agent activation

        5 rings ≈ 25 seconds (each ring is approximately 5 seconds)

        Args:
            clinic_id: Clinic identifier
            websocket_url: WebSocket URL for voice streaming
            delay_seconds: Delay in seconds before activating voice agent (default: 25)

        Returns:
            TwiML XML string
        """
        response = VoiceResponse()

        # Add delay to allow desk clerk to answer (5 rings)
        response.pause(length=delay_seconds)

        # After delay, connect to voice agent via WebSocket
        connect = Connect()
        stream = Stream(url=websocket_url)

        # Pass clinic context as parameter
        stream.parameter(name='clinicId', value=clinic_id)

        connect.append(stream)
        response.append(connect)

        return str(response)

    def generate_immediate_connect_twiml(
        self,
        clinic_id: str,
        websocket_url: str
    ) -> str:
        """
        Generate TwiML for immediate voice agent connection (no delay)
        Useful for testing or direct voice agent calls

        Args:
            clinic_id: Clinic identifier
            websocket_url: WebSocket URL for voice streaming

        Returns:
            TwiML XML string
        """
        response = VoiceResponse()

        connect = Connect()
        stream = Stream(url=websocket_url)
        stream.parameter(name='clinicId', value=clinic_id)

        connect.append(stream)
        response.append(connect)

        return str(response)

    def send_sms(
        self,
        to_number: str,
        from_number: str,
        message: str
    ) -> dict:
        """
        Send SMS message via Twilio

        Args:
            to_number: Recipient phone number
            from_number: Twilio phone number to send from
            message: SMS message content

        Returns:
            Dictionary with success status and message SID
        """
        if not self.client:
            logger.error('Twilio client not initialized')
            return {
                'success': False,
                'error': 'Twilio not configured'
            }

        try:
            message_obj = self.client.messages.create(
                body=message,
                from_=from_number,
                to=to_number
            )

            logger.info(f'SMS sent successfully: {message_obj.sid}')
            return {
                'success': True,
                'message_sid': message_obj.sid
            }

        except Exception as e:
            logger.error(f'Error sending SMS: {str(e)}')
            return {
                'success': False,
                'error': str(e)
            }

    def get_call_details(self, call_sid: str) -> dict:
        """
        Get details of a specific call

        Args:
            call_sid: Twilio call SID

        Returns:
            Dictionary with call details or error
        """
        if not self.client:
            return {
                'success': False,
                'error': 'Twilio not configured'
            }

        try:
            call = self.client.calls(call_sid).fetch()

            return {
                'success': True,
                'call': {
                    'sid': call.sid,
                    'from': call.from_,
                    'to': call.to,
                    'status': call.status,
                    'duration': call.duration,
                    'start_time': call.start_time.isoformat() if call.start_time else None,
                    'end_time': call.end_time.isoformat() if call.end_time else None,
                    'price': call.price,
                    'direction': call.direction
                }
            }

        except Exception as e:
            logger.error(f'Error fetching call details: {str(e)}')
            return {
                'success': False,
                'error': str(e)
            }

    def start_call_recording(self, call_sid: str) -> dict:
        """
        Start recording an in-progress call via Twilio REST API.
        Used alongside Media Streams (TwiML <Record> is incompatible with <Stream>).
        """
        if not self.client:
            return {'success': False, 'error': 'Twilio not configured'}

        try:
            recording = self.client.calls(call_sid).recordings.create(
                recording_channels='dual'
            )
            logger.info(f"Recording initiated: {recording.sid} for call {call_sid}")
            return {
                'success': True,
                'recording_sid': recording.sid,
                'call_sid': call_sid
            }
        except Exception as e:
            logger.error(f"Error starting recording for {call_sid}: {e}")
            return {'success': False, 'error': str(e)}

    def get_call_recording_url(self, call_sid: str) -> dict:
        """
        Get recording URL for a call (if available)

        Args:
            call_sid: Twilio call SID

        Returns:
            Dictionary with recording URL or error
        """
        if not self.client:
            return {
                'success': False,
                'error': 'Twilio not configured'
            }

        try:
            recordings = self.client.recordings.list(call_sid=call_sid)

            if recordings:
                recording = recordings[0]
                recording_url = f"https://api.twilio.com{recording.uri.replace('.json', '.mp3')}"

                return {
                    'success': True,
                    'recording_url': recording_url,
                    'recording_sid': recording.sid,
                    'duration': recording.duration
                }
            else:
                return {
                    'success': False,
                    'error': 'No recording found for this call'
                }

        except Exception as e:
            logger.error(f'Error fetching recording: {str(e)}')
            return {
                'success': False,
                'error': str(e)
            }


# Singleton instance
_twilio_service = None


def get_twilio_service() -> TwilioService:
    """Get or create TwilioService singleton instance"""
    global _twilio_service
    if _twilio_service is None:
        _twilio_service = TwilioService()
    return _twilio_service
