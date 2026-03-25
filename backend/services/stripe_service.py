"""
Stripe Payment Service

Handles all Stripe-related operations:
- Checkout session creation for subscriptions and one-time purchases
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

# Product/Price configuration
# These should match your Stripe Dashboard product/price IDs
STRIPE_PRICES = {
    # Subscriptions
    'price_1Sn4UdRvoQXPCLg5L1UXMWi5': {
        'name': 'Starter Plan',
        'type': 'subscription',
        'credits': 500,
        'tier': 'starter'
    },
    'price_1Sn4UdRvoQXPCLg5U3iui4oM': {
        'name': 'Professional Plan',
        'type': 'subscription',
        'credits': 2000,
        'tier': 'professional'
    },
    'price_1Sn4UdRvoQXPCLg59sP2vK9q': {
        'name': 'Enterprise Plan',
        'type': 'subscription',
        'credits': 10000,
        'tier': 'enterprise'
    },
    # Credit packs (one-time)
    'price_1Sn4UeRvoQXPCLg5si4uXITg': {
        'name': '100 Credits Pack',
        'type': 'one_time',
        'credits': 100
    },
    'price_1Sn4UeRvoQXPCLg5cw7dEs2O': {
        'name': '500 Credits Pack',
        'type': 'one_time',
        'credits': 500
    },
    'price_1Sn4UeRvoQXPCLg5uSMoR1bZ': {
        'name': '1000 Credits Pack',
        'type': 'one_time',
        'credits': 1000
    }
}


def create_or_get_customer(user_id: str, email: str) -> str:
    """
    Create a new Stripe customer or retrieve existing one.
    Returns the Stripe customer ID.
    """
    # Search for existing customer by metadata
    customers = stripe.Customer.list(limit=1, email=email)

    if customers.data:
        customer = customers.data[0]
        # Update metadata if needed
        if customer.metadata.get('user_id') != user_id:
            stripe.Customer.modify(
                customer.id,
                metadata={'user_id': user_id}
            )
        return customer.id

    # Create new customer
    customer = stripe.Customer.create(
        email=email,
        metadata={
            'user_id': user_id
        }
    )
    return customer.id


def create_checkout_session(
    user_id: str,
    email: str,
    price_id: str,
    mode: str,
    success_url: str,
    cancel_url: str,
    credits: Optional[int] = None,
    org_id: Optional[str] = None,
) -> Dict[str, str]:
    """
    Create a Stripe Checkout Session.

    Args:
        user_id: Internal user ID
        email: Customer email
        price_id: Stripe price ID
        mode: 'subscription' or 'payment'
        success_url: Redirect URL on success
        cancel_url: Redirect URL on cancel
        credits: Number of credits (for one-time purchases)

    Returns:
        Dict with sessionId and url
    """
    # Get or create customer
    customer_id = create_or_get_customer(user_id, email)

    # Prepare metadata
    metadata = {
        'user_id': user_id,
        'price_id': price_id,
    }
    if org_id:
        metadata['org_id'] = org_id

    if credits:
        metadata['credits'] = str(credits)

    # Get price info
    price_info = STRIPE_PRICES.get(price_id, {})
    if price_info.get('tier'):
        metadata['tier'] = price_info['tier']
    if price_info.get('credits'):
        metadata['credits'] = str(price_info['credits'])

    # Create checkout session
    session_params = {
        'customer': customer_id,
        'payment_method_types': ['card'],
        'line_items': [{
            'price': price_id,
            'quantity': 1
        }],
        'mode': mode,
        'success_url': success_url,
        'cancel_url': cancel_url,
        'metadata': metadata,
        'client_reference_id': user_id
    }

    # Add subscription-specific options
    if mode == 'subscription':
        session_params['subscription_data'] = {
            'metadata': metadata
        }

    session = stripe.checkout.Session.create(**session_params)

    return {
        'sessionId': session.id,
        'url': session.url
    }


def create_portal_session(user_id: str, return_url: str) -> str:
    """
    Create a Stripe Customer Portal session for subscription management.

    Returns:
        Portal URL
    """
    # Find customer by user_id
    customers = stripe.Customer.search(
        query=f"metadata['user_id']:'{user_id}'"
    )

    if not customers.data:
        raise ValueError(f"No customer found for user {user_id}")

    customer_id = customers.data[0].id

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
