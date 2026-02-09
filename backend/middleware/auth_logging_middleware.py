"""
Authentication Logging Middleware
Logs all authentication attempts to Firestore security_logs collection
"""

import os
from datetime import datetime
from pathlib import Path
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore
from fastapi import Request

# Load environment variables
backend_env = Path(__file__).resolve().parents[1] / '.env'
if backend_env.exists():
    load_dotenv(dotenv_path=backend_env)

# Initialize Firebase if not already done
if not firebase_admin._apps:
    cred_path = os.getenv('GOOGLE_APPLICATION_CREDENTIALS')
    if cred_path and Path(cred_path).exists():
        cred = credentials.Certificate(cred_path)
        firebase_admin.initialize_app(cred)

# Get Firestore client
db = firestore.client() if firebase_admin._apps else None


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
    Log authentication event to Firestore security_logs collection

    Args:
        event_type: 'login_success', 'login_failed', 'logout', 'password_reset', etc.
        username: Username attempting authentication
        request: FastAPI Request object
        success: Whether the authentication was successful
        failure_reason: Reason for failure (if applicable)
        user_id: User ID (if successful)
        clinic_id: Clinic ID (if applicable)
    """
    if not db:
        print("[AuthLogging] Firestore not available, logging to console")
        print(f"[AuthLogging] {event_type}: {username} from {request.client.host}")
        return

    try:
        # Get client info
        client_host = request.client.host if request.client else 'unknown'
        user_agent = request.headers.get('user-agent', 'unknown')

        # Create log entry
        log_entry = {
            'timestamp': firestore.SERVER_TIMESTAMP,
            'eventType': event_type,
            'username': username,
            'success': success,
            'ipAddress': client_host,
            'userAgent': user_agent,
        }

        # Add optional fields
        if failure_reason:
            log_entry['failureReason'] = failure_reason

        if user_id:
            log_entry['userId'] = user_id

        if clinic_id:
            log_entry['clinicId'] = clinic_id

        # Save to Firestore
        db.collection('security_logs').add(log_entry)

        print(f"[AuthLogging] Logged {event_type} for {username} from {client_host}")

    except Exception as e:
        print(f"[AuthLogging] Error logging event: {e}")
        # Don't fail the request if logging fails


async def log_login_success(username: str, request: Request, user_id: str, clinic_id: str = None):
    """
    Log successful login

    Args:
        username: Username that logged in
        request: FastAPI Request object
        user_id: User ID
        clinic_id: Clinic ID (if applicable)
    """
    await log_auth_event(
        event_type='login_success',
        username=username,
        request=request,
        success=True,
        user_id=user_id,
        clinic_id=clinic_id
    )


async def log_login_failed(username: str, request: Request, reason: str):
    """
    Log failed login attempt

    Args:
        username: Username that attempted login
        request: FastAPI Request object
        reason: Reason for failure ('Invalid password', 'User not found', etc.)
    """
    await log_auth_event(
        event_type='login_failed',
        username=username,
        request=request,
        success=False,
        failure_reason=reason
    )


async def log_logout(username: str, request: Request, user_id: str, clinic_id: str = None):
    """
    Log logout event

    Args:
        username: Username that logged out
        request: FastAPI Request object
        user_id: User ID
        clinic_id: Clinic ID (if applicable)
    """
    await log_auth_event(
        event_type='logout',
        username=username,
        request=request,
        success=True,
        user_id=user_id,
        clinic_id=clinic_id
    )


async def log_password_reset(username: str, request: Request):
    """
    Log password reset request

    Args:
        username: Username requesting password reset
        request: FastAPI Request object
    """
    await log_auth_event(
        event_type='password_reset',
        username=username,
        request=request,
        success=True
    )


async def log_account_locked(username: str, request: Request, reason: str):
    """
    Log account lockout

    Args:
        username: Username that was locked
        request: FastAPI Request object
        reason: Reason for lockout
    """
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

        # Log certain endpoints automatically
        path = request.url.path

        # Add logic here to automatically log specific routes if needed
        # For now, we'll use explicit logging in route handlers

        return response
