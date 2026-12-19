/**
 * Subscription payments, through Stripe's own checkout and billing pages.
 * Prices are set in the backend (services/stripe_service.py).
 */

import { supabase } from './supabaseClient';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function post(path, body) {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/api/stripe${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(session?.access_token && { Authorization: `Bearer ${session.access_token}` }),
        },
        body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong. Please try again.');
    }
    return data;
}

/** Returns the address of the page where the clinic pays for a plan. */
export async function createSubscriptionCheckout(userId, plan, email) {
    const back = `${window.location.origin}${window.location.pathname}`;
    const { url } = await post('/create-checkout-session', {
        userId,
        email,
        plan,
        successUrl: `${back}?billing=success`,
        cancelUrl: `${back}?billing=cancelled`,
    });
    return url;
}

/** Returns the address of the page where the clinic manages its card or cancels. */
export async function createCustomerPortalSession(userId) {
    const { url } = await post('/create-portal-session', {
        userId,
        returnUrl: `${window.location.origin}${window.location.pathname}?billing=managed`,
    });
    return url;
}
