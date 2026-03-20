"""
JWT Authentication Dependencies for FastAPI
Verifies Supabase Auth JWTs and enforces role-based access control.

Uses Supabase's auth.getUser() API to verify tokens, which handles
both HS256 and ES256 signed JWTs automatically.
"""

import os
import logging
import time
from typing import Optional

import httpx
from fastapi import Depends, Header, HTTPException, Request

from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")

# Cache: auth_id → (user profile, timestamp) — TTL 5 minutes, max 500 entries
_user_cache: dict = {}
_CACHE_TTL = 300  # seconds
_CACHE_MAX_SIZE = 500


async def get_current_user(request: Request) -> dict:
    """
    Extract and verify Supabase JWT from Authorization header.
    Verifies the token via Supabase Auth API, then looks up the user profile.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

    token = auth_header[7:]

    if not SUPABASE_URL or not SUPABASE_ANON_KEY:
        logger.error("SUPABASE_URL/SUPABASE_ANON_KEY not configured")
        raise HTTPException(status_code=500, detail="Authentication not configured")

    # Verify token via Supabase Auth API
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": SUPABASE_ANON_KEY,
                },
                timeout=5.0,
            )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Auth service timeout")
    except Exception as e:
        logger.error(f"Auth verification request failed: {e}")
        raise HTTPException(status_code=502, detail="Auth service unavailable")

    if resp.status_code == 401:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    if resp.status_code != 200:
        logger.warning(f"Supabase auth returned {resp.status_code}: {resp.text[:200]}")
        raise HTTPException(status_code=401, detail="Token verification failed")

    auth_user = resp.json()
    user_id = auth_user.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    # Look up user profile from DB (with TTL cache)
    if user_id in _user_cache:
        cached, cached_at = _user_cache[user_id]
        if time.time() - cached_at < _CACHE_TTL and cached.get("active", False):
            return cached
        else:
            del _user_cache[user_id]

    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        result = (
            db.client.table("users")
            .select("*")
            .eq("auth_id", user_id)
            .single()
            .execute()
        )
    except Exception as e:
        logger.error(f"User lookup failed for auth_id={user_id}: {e}")
        raise HTTPException(status_code=500, detail="User lookup failed")

    if not result.data:
        raise HTTPException(status_code=403, detail="User profile not found")

    if not result.data.get("active", False):
        raise HTTPException(status_code=403, detail="Account is disabled")

    # Cache the profile with TTL (evict oldest if over limit)
    if len(_user_cache) >= _CACHE_MAX_SIZE:
        oldest_key = min(_user_cache, key=lambda k: _user_cache[k][1])
        del _user_cache[oldest_key]
    _user_cache[user_id] = (result.data, time.time())
    return result.data


async def require_platform_admin(user: dict = Depends(get_current_user)) -> dict:
    """Require the user to have platform_admin role."""
    if user.get("role") != "platform_admin":
        raise HTTPException(status_code=403, detail="Platform admin access required")
    return user


async def require_authenticated(user: dict = Depends(get_current_user)) -> dict:
    """Require any authenticated user with an active account."""
    return user


def require_org_access(org_id_param: str = "org_id"):
    """
    Factory that returns a dependency verifying the user belongs to the
    given org (or is a platform_admin).
    Usage: Depends(require_org_access("org_id"))
    """

    async def _check(request: Request, user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") == "platform_admin":
            return user

        target_org_id = request.path_params.get(org_id_param)
        if target_org_id and str(user.get("org_id")) != str(target_org_id):
            raise HTTPException(status_code=403, detail="Access denied to this organization")

        return user

    return _check


async def require_internal_api_key(x_api_key: str = Header(None)) -> str:
    """
    Dependency for machine-to-machine routes.
    Validates the X-Api-Key header against HEALIX_INTERNAL_API_KEY env var.
    """
    expected = os.getenv("HEALIX_INTERNAL_API_KEY", "")
    if not expected:
        logger.error("HEALIX_INTERNAL_API_KEY not configured")
        raise HTTPException(status_code=500, detail="Internal API key not configured")
    if not x_api_key or x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")
    return x_api_key
