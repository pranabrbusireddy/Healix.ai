"""
Short-lived signed tokens for endpoints that can't use a login,
such as prescription links opened by WhatsApp and phone audio streams.

Tokens are signed with HEALIX_SIGNING_SECRET, which must stay on the server.
Each token is tied to a purpose and a subject, so a token made for one
prescription or call can't be used anywhere else.
"""

import hashlib
import hmac
import os
import time

MIN_SECRET_LENGTH = 32


def _signature(purpose: str, subject: str, expiry: int) -> str:
    secret = os.getenv("HEALIX_SIGNING_SECRET", "")
    if len(secret) < MIN_SECRET_LENGTH:
        raise RuntimeError(
            f"HEALIX_SIGNING_SECRET must be set to at least {MIN_SECRET_LENGTH} characters"
        )
    message = f"{purpose}:{subject}:{expiry}"
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def create_token(purpose: str, subject: str, ttl_seconds: int) -> str:
    """Return a token in the form {expiry}.{signature}."""
    expiry = int(time.time()) + ttl_seconds
    return f"{expiry}.{_signature(purpose, subject, expiry)}"


def verify_token(purpose: str, subject: str, token: str) -> bool:
    """Return True if the token is valid for this purpose and subject and unexpired."""
    expiry_text, _, signature = (token or "").partition(".")
    if not (expiry_text.isascii() and expiry_text.isdigit()) or not signature.isascii():
        return False
    expiry = int(expiry_text)
    if time.time() > expiry:
        return False
    return hmac.compare_digest(signature, _signature(purpose, subject, expiry))
