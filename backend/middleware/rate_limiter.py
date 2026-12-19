"""
Rate Limiting Middleware
Uses slowapi with in-memory storage for per-IP and per-user rate limiting.
"""

import os

from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware


def client_address(request) -> str:
    """
    The visitor's address. On Render every request arrives from Render's own proxy,
    so without this all visitors would share one limit. Render's edge sets
    CF-Connecting-IP itself; anywhere else a visitor could fake it, so it's ignored.
    """
    if os.getenv("RENDER"):
        return request.headers.get("CF-Connecting-IP") or get_remote_address(request)
    return get_remote_address(request)


limiter = Limiter(key_func=client_address)
