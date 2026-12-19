"""
Stripe API Routes

FastAPI router for Stripe-related endpoints:
- Checkout session creation
- Customer portal
- Webhook handling
- Session verification
"""

import logging
import os
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Header
from pydantic import BaseModel

from middleware.auth import require_authenticated
from services.supabase_service import get_supabase_service

logger = logging.getLogger(__name__)

# Import stripe service
try:
    from backend.services.stripe_service import (
        create_checkout_session,
        create_portal_session,
        verify_checkout_session,
        handle_webhook_event,
        cancel_subscription,
        get_subscription
    )
except ImportError:
    from services.stripe_service import (
        create_checkout_session,
        create_portal_session,
        verify_checkout_session,
        handle_webhook_event,
        cancel_subscription,
        get_subscription
    )

router = APIRouter(prefix="/api/stripe", tags=["stripe"])

# Allowed domains for Stripe redirect URLs
_ALLOWED_REDIRECT_DOMAINS = {
    "healix.ai", "www.healix.ai",
    "healix-clinicos.vercel.app", "healixdental.vercel.app",
    "localhost", "127.0.0.1",
}


def _validate_redirect_url(url: str, field_name: str) -> None:
    """Ensure redirect URLs point to an allowed domain."""
    from urllib.parse import urlparse
    parsed = urlparse(url)
    host = parsed.hostname or ""
    if host not in _ALLOWED_REDIRECT_DOMAINS:
        raise HTTPException(status_code=400, detail=f"Invalid {field_name} domain")


# Roles that can see the Billing tab
_BILLING_ROLES = {"org_owner", "clinic_admin", "platform_admin"}


def _get_billing_org(user: dict) -> dict:
    """
    Return the signed-in user's own organization billing record.
    Billing routes use this instead of IDs sent by the browser.
    """
    if user.get("role") not in _BILLING_ROLES:
        raise HTTPException(status_code=403, detail="Billing access required")
    org_id = user.get("org_id")
    if not org_id:
        raise HTTPException(status_code=403, detail="No organization on this account")

    db = get_supabase_service()
    if not db or not db.client:
        raise HTTPException(status_code=503, detail="Database unavailable")
    result = (
        db.client.table("organizations")
        .select("id, stripe_customer_id, stripe_subscription_id, billing_status")
        .eq("id", org_id)
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Organization not found")
    return result.data[0]


def _require_own_subscription(subscription_id: str, user: dict) -> None:
    """Raise 404 unless the subscription belongs to the user's organization."""
    if subscription_id != _get_billing_org(user).get("stripe_subscription_id"):
        raise HTTPException(status_code=404, detail="Subscription not found")


# Stripe's subscription statuses, in the words our database allows
_BILLING_STATUS = {
    "active": "active", "trialing": "trialing",
    "past_due": "past_due", "unpaid": "past_due", "paused": "past_due",
    "canceled": "cancelled", "incomplete_expired": "cancelled",
}


class CheckoutSessionRequest(BaseModel):
    plan: Literal["starter", "professional", "enterprise"]
    successUrl: str
    cancelUrl: str


class PortalSessionRequest(BaseModel):
    returnUrl: str


class CancelSubscriptionRequest(BaseModel):
    subscriptionId: str
    atPeriodEnd: bool = True


@router.post("/create-checkout-session")
async def create_checkout(request: CheckoutSessionRequest, user: dict = Depends(require_authenticated)):
    """
    Create a Stripe Checkout Session for a monthly plan.
    """
    _validate_redirect_url(request.successUrl, "successUrl")
    _validate_redirect_url(request.cancelUrl, "cancelUrl")
    org = _get_billing_org(user)
    if not os.getenv("STRIPE_SECRET_KEY"):
        raise HTTPException(status_code=503, detail="Online payment isn't available yet. Please contact Healix.")
    if org.get("stripe_subscription_id") and org.get("billing_status") in ("active", "past_due", "trialing"):
        raise HTTPException(
            status_code=409,
            detail="You already have a subscription. Please contact Healix to change your plan.",
        )

    try:
        result = create_checkout_session(
            user_id=str(user["id"]),
            email=user["email"],
            plan=request.plan,
            success_url=request.successUrl,
            cancel_url=request.cancelUrl,
            org_id=str(org["id"]),
            customer_id=org.get("stripe_customer_id"),
        )
        return result
    except Exception as e:
        logger.error(f"Checkout session error: {e}")
        raise HTTPException(status_code=400, detail="Failed to create checkout session")


@router.post("/create-portal-session")
async def create_portal(request: PortalSessionRequest, user: dict = Depends(require_authenticated)):
    """
    Create a Stripe Customer Portal session for subscription management.
    """
    _validate_redirect_url(request.returnUrl, "returnUrl")
    customer_id = _get_billing_org(user).get("stripe_customer_id")
    if not customer_id:
        raise HTTPException(status_code=404, detail="Customer not found")

    try:
        url = create_portal_session(
            customer_id=customer_id,
            return_url=request.returnUrl
        )
        return {"url": url}
    except Exception as e:
        logger.error(f"Portal session error: {e}")
        raise HTTPException(status_code=400, detail="Failed to create portal session")


@router.get("/verify-session/{session_id}")
async def verify_session(session_id: str, user: dict = Depends(require_authenticated)):
    """
    Verify a checkout session was successful.
    """
    org = _get_billing_org(user)
    try:
        result = verify_checkout_session(session_id)
        if (result.get("metadata") or {}).get("org_id") != str(org["id"]):
            raise HTTPException(status_code=404, detail="Session not found")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Session verification error: {e}")
        raise HTTPException(status_code=400, detail="Failed to verify session")


@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: str = Header(None, alias="Stripe-Signature")
):
    """
    Handle Stripe webhook events.

    Events handled:
    - checkout.session.completed: Process successful payments
    - customer.subscription.created/updated/deleted: Subscription changes
    - invoice.paid/payment_failed: Payment status
    """
    if not stripe_signature:
        raise HTTPException(status_code=400, detail="Missing Stripe signature")

    payload = await request.body()

    try:
        event_data = handle_webhook_event(payload, stripe_signature)

        event_type = event_data['event_type']
        data = event_data['data']

        updates = None
        match = None
        if event_type == 'checkout.session.completed':
            metadata = data.get('metadata') or {}
            paid = data.get('payment_status') in ('paid', 'no_payment_required')
            if data.get('mode') == 'subscription' and metadata.get('org_id') and metadata.get('tier') and paid:
                match = ("id", metadata['org_id'])
                updates = {
                    "stripe_customer_id": data.get('customer'),
                    "stripe_subscription_id": data.get('subscription'),
                    "billing_plan": metadata['tier'],
                    "plan": metadata['tier'],
                    "billing_status": "active",
                }
        elif event_type == 'customer.subscription.updated':
            status = _BILLING_STATUS.get(data.get('status'))
            if status:
                match = ("stripe_subscription_id", data.get('subscription_id'))
                updates = {"billing_status": status}
        elif event_type == 'customer.subscription.deleted':
            match = ("stripe_subscription_id", data.get('subscription_id'))
            updates = {"billing_status": "cancelled", "billing_plan": "free", "plan": "free"}
        elif event_type == 'invoice.payment_failed':
            match = ("stripe_subscription_id", data.get('subscription'))
            updates = {"billing_status": "past_due"}

        if updates and match[1]:
            try:
                updates["updated_at"] = datetime.now(timezone.utc).isoformat()
                get_supabase_service().client.table("organizations").update(updates).eq(*match).execute()
            except Exception as e:
                # An error response makes Stripe send the event again later
                logger.error(f"Failed to save billing event {event_type}: {e}")
                raise HTTPException(status_code=500, detail="Could not save billing update")

        return {"received": True, "event_type": event_type}

    except ValueError as e:
        logger.error(f"Webhook error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/cancel-subscription")
async def cancel_sub(request: CancelSubscriptionRequest, user: dict = Depends(require_authenticated)):
    """
    Cancel a subscription.
    """
    _require_own_subscription(request.subscriptionId, user)
    try:
        result = cancel_subscription(
            subscription_id=request.subscriptionId,
            at_period_end=request.atPeriodEnd
        )
        return result
    except Exception as e:
        logger.error(f"Cancel subscription error: {e}")
        raise HTTPException(status_code=400, detail="Failed to cancel subscription")


@router.get("/subscription/{subscription_id}")
async def get_sub(subscription_id: str, user: dict = Depends(require_authenticated)):
    """
    Get subscription details.
    """
    _require_own_subscription(subscription_id, user)
    try:
        result = get_subscription(subscription_id)
        return result
    except Exception as e:
        logger.error(f"Get subscription error: {e}")
        raise HTTPException(status_code=400, detail="Failed to get subscription")
