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
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Header
from pydantic import BaseModel

from middleware.auth import require_authenticated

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


class CheckoutSessionRequest(BaseModel):
    userId: str
    email: str
    priceId: str
    mode: str  # 'subscription' or 'payment'
    successUrl: str
    cancelUrl: str
    credits: Optional[int] = None
    orgId: Optional[str] = None


class PortalSessionRequest(BaseModel):
    userId: str
    returnUrl: str


class CancelSubscriptionRequest(BaseModel):
    subscriptionId: str
    atPeriodEnd: bool = True


@router.post("/create-checkout-session")
async def create_checkout(request: CheckoutSessionRequest, user: dict = Depends(require_authenticated)):
    """
    Create a Stripe Checkout Session for subscription or credit purchase.
    """
    _validate_redirect_url(request.successUrl, "successUrl")
    _validate_redirect_url(request.cancelUrl, "cancelUrl")

    try:
        result = create_checkout_session(
            user_id=request.userId,
            email=request.email,
            price_id=request.priceId,
            mode=request.mode,
            success_url=request.successUrl,
            cancel_url=request.cancelUrl,
            credits=request.credits,
            org_id=request.orgId,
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
    try:
        url = create_portal_session(
            user_id=request.userId,
            return_url=request.returnUrl
        )
        return {"url": url}
    except ValueError:
        raise HTTPException(status_code=404, detail="Customer not found")
    except Exception as e:
        logger.error(f"Portal session error: {e}")
        raise HTTPException(status_code=400, detail="Failed to create portal session")


@router.get("/verify-session/{session_id}")
async def verify_session(session_id: str, user: dict = Depends(require_authenticated)):
    """
    Verify a checkout session was successful.
    """
    try:
        result = verify_checkout_session(session_id)
        return result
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

        # Supabase client for billing updates
        try:
            from services.supabase_service import get_supabase_service
            db = get_supabase_service()
        except Exception:
            db = None

        # Process event based on type
        if event_type == 'checkout.session.completed':
            user_id = data.get('user_id')
            metadata = data.get('metadata', {})
            mode = data.get('mode')
            org_id = metadata.get('org_id')

            if mode == 'subscription' and org_id and db and db.client:
                tier = metadata.get('tier', 'starter')
                subscription_id = data.get('subscription')
                customer_id = data.get('customer')
                logger.info(f"Subscription created for org {org_id}: tier={tier}")

                try:
                    from datetime import datetime, timezone
                    db.client.table("organizations").update({
                        "stripe_customer_id": customer_id,
                        "stripe_subscription_id": subscription_id,
                        "billing_plan": tier,
                        "billing_status": "active",
                        "plan": tier,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }).eq("id", org_id).execute()
                except Exception as e:
                    logger.error(f"Failed to update org billing: {e}")

            elif mode == 'payment':
                credits = int(metadata.get('credits', 0))
                logger.info(f"Credit purchase for user {user_id}: credits={credits}")

        elif event_type == 'customer.subscription.updated':
            subscription_id = data.get('subscription_id')
            status = data.get('status')
            logger.info(f"Subscription {subscription_id} updated: status={status}")

            if db and db.client and subscription_id:
                try:
                    billing_status = "active" if status == "active" else "past_due" if status == "past_due" else status
                    from datetime import datetime, timezone
                    db.client.table("organizations").update({
                        "billing_status": billing_status,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }).eq("stripe_subscription_id", subscription_id).execute()
                except Exception as e:
                    logger.error(f"Failed to update subscription status: {e}")

        elif event_type == 'customer.subscription.deleted':
            subscription_id = data.get('subscription_id')
            metadata = data.get('metadata', {})
            logger.info(f"Subscription {subscription_id} deleted")

            if db and db.client and subscription_id:
                try:
                    from datetime import datetime, timezone
                    db.client.table("organizations").update({
                        "billing_status": "cancelled",
                        "billing_plan": "free",
                        "plan": "free",
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }).eq("stripe_subscription_id", subscription_id).execute()
                except Exception as e:
                    logger.error(f"Failed to handle subscription deletion: {e}")

        elif event_type == 'invoice.paid':
            subscription_id = data.get('subscription')
            amount = data.get('amount_paid')
            logger.info(f"Invoice paid for subscription {subscription_id}: amount={amount}")

        elif event_type == 'invoice.payment_failed':
            subscription_id = data.get('subscription')
            attempt_count = data.get('attempt_count')
            logger.warning(f"Payment failed for subscription {subscription_id}: attempt={attempt_count}")

            if db and db.client and subscription_id:
                try:
                    from datetime import datetime, timezone
                    db.client.table("organizations").update({
                        "billing_status": "past_due",
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }).eq("stripe_subscription_id", subscription_id).execute()
                except Exception as e:
                    logger.error(f"Failed to mark billing as past_due: {e}")

        return {"received": True, "event_type": event_type}

    except ValueError as e:
        logger.error(f"Webhook error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/cancel-subscription")
async def cancel_sub(request: CancelSubscriptionRequest, user: dict = Depends(require_authenticated)):
    """
    Cancel a subscription.
    """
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
    try:
        result = get_subscription(subscription_id)
        return result
    except Exception as e:
        logger.error(f"Get subscription error: {e}")
        raise HTTPException(status_code=400, detail="Failed to get subscription")
