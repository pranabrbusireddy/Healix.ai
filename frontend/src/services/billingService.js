/**
 * Billing Service (Deprecated)
 *
 * This service is kept for backward compatibility but most features are disabled.
 * The dual-clinic system doesn't use credits or subscription tiers.
 */

// Subscription tier configuration (kept for reference)
export const SUBSCRIPTION_TIERS = {
    FREE_TRIAL: {
        id: 'free_trial',
        name: 'Free Trial',
        price: 0,
        credits: 100,
        duration: 14,
        stripePriceId: null,
        features: [
            '100 credits to test',
            '1 Location',
            'Voice & Chat Scheduling',
            'Basic Analytics',
            'Email Support',
        ],
        limits: { locations: 1, rolloverCredits: 0 }
    }
};

// Credit pack configuration (kept for reference)
export const CREDIT_PACKS = [];

// Credit costs per action (kept for reference)
export const CREDIT_COSTS = {
    VOICE_CALL: 0,
    CHAT_SESSION: 0,
    ANALYTICS_REFRESH: 0,
    CALENDAR_SYNC: 0,
};

/**
 * All billing functions are deprecated and return mock/empty data
 */

export async function createBillingAccount(userId, email, practiceName = '') {
    console.warn('billingService.createBillingAccount is deprecated');
    return {
        userId,
        email,
        practiceName,
        tier: 'free_trial',
        credits: 999999,
        creditsUsed: 0
    };
}

export async function getBillingAccount(userId) {
    console.warn('billingService.getBillingAccount is deprecated');
    return {
        id: userId,
        userId,
        tier: 'free_trial',
        credits: 999999,
        creditsUsed: 0
    };
}

export async function updateBillingAccount(userId, updates) {
    console.warn('billingService.updateBillingAccount is deprecated');
    return { success: true };
}

export async function useCredits(userId, action, amount, metadata = {}) {
    // Always succeed - credits are unlimited in dual-clinic system
    return {
        success: true,
        creditsRemaining: 999999
    };
}

export async function addCredits(userId, amount, source, transactionId = null) {
    console.warn('billingService.addCredits is deprecated');
    return { success: true };
}

export async function recordSubscription(userId, subscriptionData) {
    console.warn('billingService.recordSubscription is deprecated');
    return { success: true };
}

export async function getCreditUsageHistory(userId, limitCount = 50) {
    console.warn('billingService.getCreditUsageHistory is deprecated');
    return [];
}

export async function getTransactionHistory(userId, limitCount = 50) {
    console.warn('billingService.getTransactionHistory is deprecated');
    return [];
}

export async function updateStripeCustomerId(userId, stripeCustomerId) {
    console.warn('billingService.updateStripeCustomerId is deprecated');
    return { success: true };
}

export async function handleSubscriptionRenewal(userId, tierId) {
    console.warn('billingService.handleSubscriptionRenewal is deprecated');
    return { success: true };
}

export function isTrialExpired(account) {
    // Trials never expire in dual-clinic system
    return false;
}

export function getTierById(tierId) {
    return SUBSCRIPTION_TIERS.FREE_TRIAL;
}

export default {
    SUBSCRIPTION_TIERS,
    CREDIT_PACKS,
    CREDIT_COSTS,
    createBillingAccount,
    getBillingAccount,
    updateBillingAccount,
    useCredits,
    addCredits,
    recordSubscription,
    getCreditUsageHistory,
    getTransactionHistory,
    updateStripeCustomerId,
    handleSubscriptionRenewal,
    isTrialExpired,
    getTierById
};
