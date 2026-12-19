"""
Stripe Payment Service

Handles all Stripe-related operations:
- Checkout session creation for subscriptions
- Customer portal sessions
- Webhook event handling
- Customer management
"""

import os
import stripe
from datetime import datetime
from typing import Optional, Dict, Any

# Initialize Stripe with secret key
stripe.api_key = os.getenv('STRIPE_SECRET_KEY')

# Webhook secret for verifying webhook signatures
WEBHOOK_SECRET = os.getenv('STRIPE_WEBHOOK_SECRET')  # Must be set to verify webhooks

# What each paid plan costs per month, in rupees. Stripe is given these amounts
# directly, so clinics are charged what the billing page shows.
# Keep in step with PLAN_PRICING in frontend/src/components/ClinicBilling.jsx.
PLAN_PRICES_INR = {"starter": 999, "professional": 2999, "enterprise": 8999}


def create_customer(user_id: str, email: str, org_id: str) -> str:
    """Create a Stripe customer for an organization and return its ID."""
    customer = stripe.Customer.create(
        email=email,
        metadata={'user_id': user_id, 'org_id': org_id},
    )
    return customer.id


def create_checkout_session(
    user_id: str,
    email: str,
    plan: str,
    success_url: str,
    cancel_url: str,
    org_id: str,
    customer_id: Optional[str] = None,
) -> Dict[str, str]:
    """Start a monthly subscription checkout for an organization."""
    amount = PLAN_PRICES_INR[plan]
    customer_id = customer_id or create_customer(user_id, email, org_id)
    metadata = {"user_id": user_id, "org_id": org_id, "tier": plan}

    session = stripe.checkout.Session.create(
        customer=customer_id,
        line_items=[{
            "quantity": 1,
            "price_data": {
                "currency": "inr",
                "unit_amount": amount * 100,
                "recurring": {"interval": "month"},
                "product_data": {"name": f"Healix {plan.title()} plan"},
            },
        }],
        mode="subscription",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata=metadata,
        client_reference_id=user_id,
        subscription_data={"metadata": metadata},
    )
    return {"sessionId": session.id, "url": session.url, "customerId": customer_id}


def create_portal_session(customer_id: str, return_url: str) -> str:
    """
    Create a Stripe Customer Portal session for subscription management.

    Returns:
        Portal URL
    """
    session = stripe.billing_portal.Session.create(
        customer=customer_id,
        return_url=return_url
    )

    return session.url


def verify_checkout_session(session_id: str) -> Dict[str, Any]:
    """
    Verify a checkout session was successful.

    Returns:
        Session details including payment status and metadata
    """
    session = stripe.checkout.Session.retrieve(
        session_id,
        expand=['subscription', 'payment_intent']
    )

    return {
        'id': session.id,
        'status': session.status,
        'payment_status': session.payment_status,
        'customer': session.customer,
        'metadata': session.metadata,
        'mode': session.mode,
        'subscription': session.subscription.id if session.subscription else None,
        'amount_total': session.amount_total,
        'currency': session.currency
    }


def handle_webhook_event(payload: bytes, sig_header: str) -> Dict[str, Any]:
    """
    Handle incoming Stripe webhook events.

    Args:
        payload: Raw request body
        sig_header: Stripe signature header

    Returns:
        Dict with event type and relevant data
    """
    if not WEBHOOK_SECRET:
        raise ValueError("STRIPE_WEBHOOK_SECRET not configured — cannot verify webhooks")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, WEBHOOK_SECRET
        )
    except ValueError as e:
        raise ValueError(f"Invalid payload: {e}")
    except stripe.error.SignatureVerificationError as e:
        raise ValueError(f"Invalid signature: {e}")

    event_type = event['type']
    data = event['data']['object']

    result = {
        'event_type': event_type,
        'event_id': event['id'],
        'data': {}
    }

    # Handle specific events
    if event_type == 'checkout.session.completed':
        result['data'] = {
            'user_id': data.get('client_reference_id'),
            'metadata': data.get('metadata', {}),
            'customer': data.get('customer'),
            'subscription': data.get('subscription'),
            'mode': data.get('mode'),
            'payment_status': data.get('payment_status')
        }

    elif event_type == 'customer.subscription.created':
        result['data'] = {
            'subscription_id': data.get('id'),
            'customer': data.get('customer'),
            'status': data.get('status'),
            'metadata': data.get('metadata', {}),
            'current_period_end': data.get('current_period_end')
        }

    elif event_type == 'customer.subscription.updated':
        result['data'] = {
            'subscription_id': data.get('id'),
            'customer': data.get('customer'),
            'status': data.get('status'),
            'cancel_at_period_end': data.get('cancel_at_period_end'),
            'current_period_end': data.get('current_period_end')
        }

    elif event_type == 'customer.subscription.deleted':
        result['data'] = {
            'subscription_id': data.get('id'),
            'customer': data.get('customer'),
            'metadata': data.get('metadata', {})
        }

    elif event_type == 'invoice.paid':
        result['data'] = {
            'invoice_id': data.get('id'),
            'customer': data.get('customer'),
            'subscription': data.get('subscription'),
            'amount_paid': data.get('amount_paid'),
            'metadata': data.get('metadata', {})
        }

    elif event_type == 'invoice.payment_failed':
        result['data'] = {
            'invoice_id': data.get('id'),
            'customer': data.get('customer'),
            'subscription': data.get('subscription'),
            'attempt_count': data.get('attempt_count')
        }

    return result


def cancel_subscription(subscription_id: str, at_period_end: bool = True) -> Dict[str, Any]:
    """
    Cancel a subscription.

    Args:
        subscription_id: Stripe subscription ID
        at_period_end: If True, cancel at end of billing period

    Returns:
        Updated subscription details
    """
    if at_period_end:
        subscription = stripe.Subscription.modify(
            subscription_id,
            cancel_at_period_end=True
        )
    else:
        subscription = stripe.Subscription.delete(subscription_id)

    return {
        'id': subscription.id,
        'status': subscription.status,
        'cancel_at_period_end': subscription.cancel_at_period_end,
        'current_period_end': subscription.current_period_end
    }


def get_subscription(subscription_id: str) -> Dict[str, Any]:
    """
    Get subscription details.
    """
    subscription = stripe.Subscription.retrieve(subscription_id)

    return {
        'id': subscription.id,
        'status': subscription.status,
        'customer': subscription.customer,
        'current_period_start': subscription.current_period_start,
        'current_period_end': subscription.current_period_end,
        'cancel_at_period_end': subscription.cancel_at_period_end,
        'metadata': subscription.metadata
    }
