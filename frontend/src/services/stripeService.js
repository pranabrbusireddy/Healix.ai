/**
 * Stripe Payment Service
 *
 * Handles Stripe integration for:
 * - Subscription checkout
 * - Credit pack purchases
 * - Payment method management
 * - Webhook handling
 */

import { loadStripe } from '@stripe/stripe-js';
import { supabase } from './supabaseClient';

async function getAuthHeaders() {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token
        ? { 'Authorization': `Bearer ${session.access_token}` }
        : {};
}

// Initialize Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

// API endpoint for Stripe operations (backend)
const STRIPE_API_URL = import.meta.env.VITE_API_URL || 'https://healix.onrender.com';

// Product/Price configuration - These should match your Stripe Dashboard
export const STRIPE_PRODUCTS = {
    // Subscription plans
    STARTER: {
        priceId: 'price_1Sn4UdRvoQXPCLg5L1UXMWi5',
        name: 'Starter Plan',
        type: 'subscription',
        amount: 4900, // $49.00 in cents
        interval: 'month'
    },
    PROFESSIONAL: {
        priceId: 'price_1Sn4UdRvoQXPCLg5U3iui4oM',
        name: 'Professional Plan',
        type: 'subscription',
        amount: 14900, // $149.00 in cents
        interval: 'month'
    },
    ENTERPRISE: {
        priceId: 'price_1Sn4UdRvoQXPCLg59sP2vK9q',
        name: 'Enterprise Plan',
        type: 'subscription',
        amount: 49900, // $499.00 in cents
        interval: 'month'
    },
    // Credit packs (one-time purchases)
    CREDITS_100: {
        priceId: 'price_1Sn4UeRvoQXPCLg5si4uXITg',
        name: '100 Credits Pack',
        type: 'one_time',
        amount: 1500, // $15.00 in cents
        credits: 100
    },
    CREDITS_500: {
        priceId: 'price_1Sn4UeRvoQXPCLg5cw7dEs2O',
        name: '500 Credits Pack',
        type: 'one_time',
        amount: 5900, // $59.00 in cents
        credits: 500
    },
    CREDITS_1000: {
        priceId: 'price_1Sn4UeRvoQXPCLg5uSMoR1bZ',
        name: '1000 Credits Pack',
        type: 'one_time',
        amount: 9900, // $99.00 in cents
        credits: 1000
    }
};

/**
 * Create Stripe Checkout Session for subscriptions
 */
export async function createSubscriptionCheckout(userId, tierId, email) {
    const tierMap = {
        'starter': STRIPE_PRODUCTS.STARTER,
        'professional': STRIPE_PRODUCTS.PROFESSIONAL,
        'enterprise': STRIPE_PRODUCTS.ENTERPRISE
    };

    const product = tierMap[tierId];
    if (!product) {
        throw new Error('Invalid subscription tier');
    }

    try {
        const authHeaders = await getAuthHeaders();
        const response = await fetch(`${STRIPE_API_URL}/api/stripe/create-checkout-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({
                userId,
                email,
                priceId: product.priceId,
                mode: 'subscription',
                successUrl: `${window.location.origin}/billing?success=true&session_id={CHECKOUT_SESSION_ID}`,
                cancelUrl: `${window.location.origin}/pricing?canceled=true`
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create checkout session');
        }

        const { sessionId, url } = await response.json();
        return { sessionId, url };
    } catch (error) {
        console.error('Stripe checkout error:', error);
        throw error;
    }
}

/**
 * Create Stripe Checkout Session for credit pack purchase
 */
export async function createCreditPackCheckout(userId, packId, email) {
    const packMap = {
        'pack_100': STRIPE_PRODUCTS.CREDITS_100,
        'pack_500': STRIPE_PRODUCTS.CREDITS_500,
        'pack_1000': STRIPE_PRODUCTS.CREDITS_1000
    };

    const product = packMap[packId];
    if (!product) {
        throw new Error('Invalid credit pack');
    }

    try {
        const authHeaders = await getAuthHeaders();
        const response = await fetch(`${STRIPE_API_URL}/api/stripe/create-checkout-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({
                userId,
                email,
                priceId: product.priceId,
                mode: 'payment',
                credits: product.credits,
                successUrl: `${window.location.origin}/billing?success=true&credits=${product.credits}&session_id={CHECKOUT_SESSION_ID}`,
                cancelUrl: `${window.location.origin}/pricing?canceled=true`
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create checkout session');
        }

        const { sessionId, url } = await response.json();
        return { sessionId, url };
    } catch (error) {
        console.error('Stripe checkout error:', error);
        throw error;
    }
}

/**
 * Redirect to Stripe Checkout
 */
export async function redirectToCheckout(sessionId) {
    const stripe = await stripePromise;
    const { error } = await stripe.redirectToCheckout({ sessionId });

    if (error) {
        console.error('Stripe redirect error:', error);
        throw error;
    }
}

/**
 * Direct redirect to checkout URL
 */
export function redirectToCheckoutUrl(url) {
    window.location.href = url;
}

/**
 * Create customer portal session (for managing subscriptions)
 */
export async function createCustomerPortalSession(userId) {
    try {
        const authHeaders = await getAuthHeaders();
        const response = await fetch(`${STRIPE_API_URL}/api/stripe/create-portal-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({
                userId,
                returnUrl: `${window.location.origin}/billing`
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create portal session');
        }

        const { url } = await response.json();
        return url;
    } catch (error) {
        console.error('Portal session error:', error);
        throw error;
    }
}

/**
 * Verify checkout session (after redirect back)
 */
export async function verifyCheckoutSession(sessionId) {
    try {
        const authHeaders = await getAuthHeaders();
        const response = await fetch(`${STRIPE_API_URL}/api/stripe/verify-session/${sessionId}`, {
            headers: authHeaders,
        });

        if (!response.ok) {
            throw new Error('Failed to verify session');
        }

        return await response.json();
    } catch (error) {
        console.error('Session verification error:', error);
        throw error;
    }
}

/**
 * Get Stripe instance for custom integrations
 */
export async function getStripeInstance() {
    return stripePromise;
}

/**
 * Format price for display
 */
export function formatPrice(amountInCents) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amountInCents / 100);
}

export default {
    STRIPE_PRODUCTS,
    createSubscriptionCheckout,
    createCreditPackCheckout,
    redirectToCheckout,
    redirectToCheckoutUrl,
    createCustomerPortalSession,
    verifyCheckoutSession,
    getStripeInstance,
    formatPrice
};
