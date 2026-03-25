"""
Authentication Logging Middleware
Logs all authentication attempts to Supabase security_logs table
"""

import os
import logging
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv
from fastapi import Request

from supabase import create_client, Client

logger = logging.getLogger(__name__)

# Load environment variables
backend_env = Path(__file__).resolve().parents[1] / '.env'
if backend_env.exists():
    load_dotenv(dotenv_path=backend_env)

# Initialize Supabase client
_supabase: Client = None

def _get_supabase() -> Client:
    global _supabase
    if _supabase is not None:
        return _supabase

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_KEY") or os.getenv("SUPABASE_ANON_KEY")

    if not url or not key:
        logger.warning("[AuthLogging] Supabase credentials not configured")
        return None

    for key_name in ["SUPABASE_SERVICE_KEY", "SUPABASE_ANON_KEY"]:
        candidate = os.getenv(key_name)
        if not candidate:
            continue
        try:
            _supabase = create_client(url, candidate)
            logger.info(f"[AuthLogging] Supabase client initialised with {key_name}")
            return _supabase
        except Exception as e:
            logger.warning(f"[AuthLogging] Supabase init with {key_name} failed: {e}")

    logger.error("[AuthLogging] Could not initialise Supabase client")
    return None


async def log_auth_event(
    event_type: str,
    username: str,
    request: Request,
    success: bool = True,
    failure_reason: str = None,
    user_id: str = None,
    clinic_id: str = None
):
    """
    Log authentication event to Supabase security_logs table

    Args:
        event_type: 'login_success', 'login_failed', 'logout', 'password_reset', etc.
        username: Username attempting authentication
        request: FastAPI Request object
        success: Whether the authentication was successful
        failure_reason: Reason for failure (if applicable)
        user_id: User ID (if successful)
        clinic_id: Clinic ID (if applicable)
    """
    db = _get_supabase()
    if not db:
        logger.warning(f"[AuthLogging] Supabase not available, logging to console")
        logger.info(f"[AuthLogging] {event_type}: {username} from {request.client.host}")
        return

    try:
        # Get client info
        client_host = request.client.host if request.client else 'unknown'
        user_agent = request.headers.get('user-agent', 'unknown')

        # Create log entry matching Supabase security_logs schema
        log_entry = {
            'event_type': event_type,
            'username': username,
            'success': success,
            'ip_address': client_host,
            'user_agent': user_agent,
        }

        # Add optional fields
        if failure_reason:
            log_entry['failure_reason'] = failure_reason

        if user_id:
            log_entry['user_id'] = user_id

        if clinic_id:
            log_entry['clinic_id'] = clinic_id

        # Save to Supabase
        db.table('security_logs').insert(log_entry).execute()

        logger.info(f"[AuthLogging] Logged {event_type} for {username} from {client_host}")

    except Exception as e:
        logger.error(f"[AuthLogging] Error logging event: {e}")
        # Don't fail the request if logging fails


async def log_login_success(username: str, request: Request, user_id: str, clinic_id: str = None):
    """Log successful login"""
    await log_auth_event(
        event_type='login_success',
        username=username,
        request=request,
        success=True,
        user_id=user_id,
        clinic_id=clinic_id
    )


async def log_login_failed(username: str, request: Request, reason: str):
    """Log failed login attempt"""
    await log_auth_event(
        event_type='login_failed',
        username=username,
        request=request,
        success=False,
        failure_reason=reason
    )


async def log_logout(username: str, request: Request, user_id: str, clinic_id: str = None):
    """Log logout event"""
    await log_auth_event(
        event_type='logout',
        username=username,
        request=request,
        success=True,
        user_id=user_id,
        clinic_id=clinic_id
    )


async def log_password_reset(username: str, request: Request):
    """Log password reset request"""
    await log_auth_event(
        event_type='password_reset',
        username=username,
        request=request,
        success=True
    )


async def log_account_locked(username: str, request: Request, reason: str):
    """Log account lockout"""
    await log_auth_event(
        event_type='account_locked',
        username=username,
        request=request,
        success=False,
        failure_reason=reason
    )


# Middleware for automatic logging (optional)
class AuthLoggingMiddleware:
    """
    Middleware to automatically log authentication-related requests
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, request: Request, call_next):
        # Process request
        response = await call_next(request)
        return response
