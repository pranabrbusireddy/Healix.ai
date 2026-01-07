"""
Stripe API Routes

FastAPI router for Stripe-related endpoints:
- Checkout session creation
- Customer portal
- Webhook handling
- Session verification
"""

from fastapi import APIRouter, HTTPException, Request, Header
from pydantic import BaseModel
from typing import Optional
import os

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


class CheckoutSessionRequest(BaseModel):
    userId: str
    email: str
    priceId: str
    mode: str  # 'subscription' or 'payment'
    successUrl: str
    cancelUrl: str
    credits: Optional[int] = None


class PortalSessionRequest(BaseModel):
    userId: str
    returnUrl: str


class CancelSubscriptionRequest(BaseModel):
    subscriptionId: str
    atPeriodEnd: bool = True


@router.post("/create-checkout-session")
async def create_checkout(request: CheckoutSessionRequest):
    """
    Create a Stripe Checkout Session for subscription or credit purchase.
    """
    try:
        result = create_checkout_session(
            user_id=request.userId,
            email=request.email,
            price_id=request.priceId,
            mode=request.mode,
            success_url=request.successUrl,
            cancel_url=request.cancelUrl,
            credits=request.credits
        )
        return result
    except Exception as e:
        print(f"Checkout session error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/create-portal-session")
async def create_portal(request: PortalSessionRequest):
    """
    Create a Stripe Customer Portal session for subscription management.
    """
    try:
        url = create_portal_session(
            user_id=request.userId,
            return_url=request.returnUrl
        )
        return {"url": url}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        print(f"Portal session error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/verify-session/{session_id}")
async def verify_session(session_id: str):
    """
    Verify a checkout session was successful.
    """
    try:
        result = verify_checkout_session(session_id)
        return result
    except Exception as e:
        print(f"Session verification error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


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

        # Process event based on type
        if event_type == 'checkout.session.completed':
            user_id = data.get('user_id')
            metadata = data.get('metadata', {})
            mode = data.get('mode')

            if mode == 'subscription':
                # Subscription created - update user tier
                tier = metadata.get('tier')
                credits = int(metadata.get('credits', 0))
                print(f"Subscription created for user {user_id}: tier={tier}, credits={credits}")
                # TODO: Update Firebase billing account
                # await update_user_subscription(user_id, tier, credits, data.get('subscription'))

            elif mode == 'payment':
                # One-time credit purchase
                credits = int(metadata.get('credits', 0))
                print(f"Credit purchase for user {user_id}: credits={credits}")
                # TODO: Add credits to Firebase account
                # await add_user_credits(user_id, credits)

        elif event_type == 'customer.subscription.updated':
            subscription_id = data.get('subscription_id')
            status = data.get('status')
            print(f"Subscription {subscription_id} updated: status={status}")

            if status == 'canceled':
                # Subscription canceled - downgrade user
                # TODO: Handle cancellation
                pass

        elif event_type == 'customer.subscription.deleted':
            subscription_id = data.get('subscription_id')
            metadata = data.get('metadata', {})
            user_id = metadata.get('user_id')
            print(f"Subscription {subscription_id} deleted for user {user_id}")
            # TODO: Downgrade user to free tier

        elif event_type == 'invoice.paid':
            # Subscription renewal
            subscription_id = data.get('subscription')
            amount = data.get('amount_paid')
            print(f"Invoice paid for subscription {subscription_id}: amount={amount}")
            # TODO: Add monthly credits on renewal

        elif event_type == 'invoice.payment_failed':
            subscription_id = data.get('subscription')
            attempt_count = data.get('attempt_count')
            print(f"Payment failed for subscription {subscription_id}: attempt={attempt_count}")
            # TODO: Send notification to user

        return {"received": True, "event_type": event_type}

    except ValueError as e:
        print(f"Webhook error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/cancel-subscription")
async def cancel_sub(request: CancelSubscriptionRequest):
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
        print(f"Cancel subscription error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/subscription/{subscription_id}")
async def get_sub(subscription_id: str):
    """
    Get subscription details.
    """
    try:
        result = get_subscription(subscription_id)
        return result
    except Exception as e:
        print(f"Get subscription error: {e}")
        raise HTTPException(status_code=400, detail=str(e))
