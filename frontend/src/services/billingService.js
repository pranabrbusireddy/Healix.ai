/**
 * Firebase Billing Service
 *
 * Handles all billing-related operations with Firestore:
 * - User accounts and credit balances
 * - Subscription management
 * - Transaction history
 * - Credit usage tracking
 */

import { db } from './firebaseConfig';
import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    collection,
    addDoc,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    serverTimestamp,
    increment,
    runTransaction
} from 'firebase/firestore';

// Collection names
const COLLECTIONS = {
    ACCOUNTS: 'billing_accounts',
    SUBSCRIPTIONS: 'subscriptions',
    TRANSACTIONS: 'transactions',
    CREDIT_USAGE: 'credit_usage',
    INVOICES: 'invoices'
};

// Subscription tier configuration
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
    },
    STARTER: {
        id: 'starter',
        name: 'Starter',
        price: 49,
        credits: 500,
        stripePriceId: 'price_starter_monthly',
        features: [
            '500 credits/month',
            '1 Location',
            'Voice & Chat Scheduling',
            'Google Calendar Sync',
            'Basic Analytics',
            'Email Support',
        ],
        limits: { locations: 1, rolloverCredits: 0 }
    },
    PROFESSIONAL: {
        id: 'professional',
        name: 'Professional',
        price: 149,
        credits: 2000,
        popular: true,
        stripePriceId: 'price_professional_monthly',
        features: [
            '2,000 credits/month',
            'Up to 3 Locations',
            'Voice & Chat Scheduling',
            'Google Calendar Sync',
            'Advanced Analytics & Predictions',
            'Dentrix Integration',
            'Priority Support',
            'Rollover up to 500 credits',
        ],
        limits: { locations: 3, rolloverCredits: 500 }
    },
    ENTERPRISE: {
        id: 'enterprise',
        name: 'Enterprise',
        price: 499,
        credits: 10000,
        stripePriceId: 'price_enterprise_monthly',
        features: [
            '10,000 credits/month',
            'Unlimited Locations',
            'Voice & Chat Scheduling',
            'Google Calendar Sync',
            'Enterprise Analytics',
            'All Integrations (Dentrix, Eaglesoft, Open Dental)',
            'Custom Branding',
            'Dedicated Account Manager',
            'Phone + Priority Support',
            'Unlimited Credit Rollover',
            'HIPAA BAA Included',
            'Custom API Access',
        ],
        limits: { locations: Infinity, rolloverCredits: Infinity }
    }
};

// Credit pack configuration
export const CREDIT_PACKS = [
    { id: 'pack_100', credits: 100, price: 15, perCredit: 0.15, stripePriceId: 'price_credits_100' },
    { id: 'pack_500', credits: 500, price: 59, perCredit: 0.118, stripePriceId: 'price_credits_500' },
    { id: 'pack_1000', credits: 1000, price: 99, perCredit: 0.099, stripePriceId: 'price_credits_1000' },
];

// Credit costs per action
export const CREDIT_COSTS = {
    VOICE_CALL: 3,
    CHAT_SESSION: 1,
    ANALYTICS_REFRESH: 1,
    CALENDAR_SYNC: 0,
};

/**
 * Create a new billing account for a user
 */
export async function createBillingAccount(userId, email, practiceName = '') {
    const accountRef = doc(db, COLLECTIONS.ACCOUNTS, userId);
    const existingAccount = await getDoc(accountRef);

    if (existingAccount.exists()) {
        return existingAccount.data();
    }

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    const newAccount = {
        userId,
        email,
        practiceName,
        tier: 'free_trial',
        credits: 100,
        creditsUsed: 0,
        monthlyCredits: 100,
        rolloverCredits: 0,
        locations: 1,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        paymentMethodId: null,
        trialEndsAt: trialEndsAt.toISOString(),
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: periodEnd.toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    await setDoc(accountRef, newAccount);
    return newAccount;
}

/**
 * Get billing account by user ID
 */
export async function getBillingAccount(userId) {
    const accountRef = doc(db, COLLECTIONS.ACCOUNTS, userId);
    const accountSnap = await getDoc(accountRef);

    if (!accountSnap.exists()) {
        return null;
    }

    return { id: accountSnap.id, ...accountSnap.data() };
}

/**
 * Update billing account
 */
export async function updateBillingAccount(userId, updates) {
    const accountRef = doc(db, COLLECTIONS.ACCOUNTS, userId);
    await updateDoc(accountRef, {
        ...updates,
        updatedAt: serverTimestamp()
    });
}

/**
 * Use credits - atomic operation
 */
export async function useCredits(userId, action, amount, metadata = {}) {
    const accountRef = doc(db, COLLECTIONS.ACCOUNTS, userId);

    try {
        const result = await runTransaction(db, async (transaction) => {
            const accountSnap = await transaction.get(accountRef);

            if (!accountSnap.exists()) {
                throw new Error('Account not found');
            }

            const account = accountSnap.data();

            if (account.credits < amount) {
                throw new Error('Insufficient credits');
            }

            // Update credits
            transaction.update(accountRef, {
                credits: increment(-amount),
                creditsUsed: increment(amount),
                updatedAt: serverTimestamp()
            });

            // Record usage
            const usageRef = doc(collection(db, COLLECTIONS.CREDIT_USAGE));
            transaction.set(usageRef, {
                userId,
                action,
                credits: amount,
                metadata,
                timestamp: serverTimestamp()
            });

            return {
                success: true,
                creditsRemaining: account.credits - amount
            };
        });

        return result;
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Add credits to account (after purchase)
 */
export async function addCredits(userId, amount, source, transactionId = null) {
    const accountRef = doc(db, COLLECTIONS.ACCOUNTS, userId);

    await updateDoc(accountRef, {
        credits: increment(amount),
        updatedAt: serverTimestamp()
    });

    // Record transaction
    await addDoc(collection(db, COLLECTIONS.TRANSACTIONS), {
        userId,
        type: 'credit_purchase',
        credits: amount,
        source,
        transactionId,
        timestamp: serverTimestamp()
    });

    return { success: true };
}

/**
 * Record a subscription change
 */
export async function recordSubscription(userId, subscriptionData) {
    const subscriptionRef = doc(db, COLLECTIONS.SUBSCRIPTIONS, userId);

    await setDoc(subscriptionRef, {
        ...subscriptionData,
        userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });

    // Update account with new tier
    const tier = Object.values(SUBSCRIPTION_TIERS).find(
        t => t.stripePriceId === subscriptionData.stripePriceId
    );

    if (tier) {
        const periodEnd = new Date();
        periodEnd.setDate(periodEnd.getDate() + 30);

        await updateBillingAccount(userId, {
            tier: tier.id,
            credits: tier.credits,
            monthlyCredits: tier.credits,
            stripeSubscriptionId: subscriptionData.stripeSubscriptionId,
            currentPeriodStart: new Date().toISOString(),
            currentPeriodEnd: periodEnd.toISOString()
        });
    }
}

/**
 * Get credit usage history
 */
export async function getCreditUsageHistory(userId, limitCount = 50) {
    try {
        const usageQuery = query(
            collection(db, COLLECTIONS.CREDIT_USAGE),
            where('userId', '==', userId),
            orderBy('timestamp', 'desc'),
            limit(limitCount)
        );

        const snapshot = await getDocs(usageQuery);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        // If index doesn't exist yet, return empty array
        // User should create index via Firebase console
        if (error.code === 'failed-precondition') {
            console.warn('Firebase index required for credit_usage. Create it at:', error.message.match(/https:\/\/[^\s]+/)?.[0]);
            return [];
        }
        throw error;
    }
}

/**
 * Get transaction history
 */
export async function getTransactionHistory(userId, limitCount = 50) {
    try {
        const txQuery = query(
            collection(db, COLLECTIONS.TRANSACTIONS),
            where('userId', '==', userId),
            orderBy('timestamp', 'desc'),
            limit(limitCount)
        );

        const snapshot = await getDocs(txQuery);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        // If index doesn't exist yet, return empty array
        if (error.code === 'failed-precondition') {
            console.warn('Firebase index required for transactions. Create it at:', error.message.match(/https:\/\/[^\s]+/)?.[0]);
            return [];
        }
        throw error;
    }
}

/**
 * Update Stripe customer ID
 */
export async function updateStripeCustomerId(userId, stripeCustomerId) {
    await updateBillingAccount(userId, { stripeCustomerId });
}

/**
 * Handle subscription renewal (called by webhook)
 */
export async function handleSubscriptionRenewal(userId, tierId) {
    const tier = Object.values(SUBSCRIPTION_TIERS).find(t => t.id === tierId);
    if (!tier) return { success: false, error: 'Invalid tier' };

    const account = await getBillingAccount(userId);
    if (!account) return { success: false, error: 'Account not found' };

    // Calculate rollover
    const rolloverLimit = tier.limits.rolloverCredits;
    const currentCredits = account.credits;
    const rolloverCredits = Math.min(currentCredits, rolloverLimit);

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    await updateBillingAccount(userId, {
        credits: tier.credits + rolloverCredits,
        rolloverCredits,
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: periodEnd.toISOString()
    });

    // Record renewal transaction
    await addDoc(collection(db, COLLECTIONS.TRANSACTIONS), {
        userId,
        type: 'subscription_renewal',
        tier: tierId,
        credits: tier.credits,
        rolloverCredits,
        timestamp: serverTimestamp()
    });

    return { success: true };
}

/**
 * Check if trial has expired
 */
export function isTrialExpired(account) {
    if (account.tier !== 'free_trial') return false;
    return new Date(account.trialEndsAt) < new Date();
}

/**
 * Get tier by ID
 */
export function getTierById(tierId) {
    return Object.values(SUBSCRIPTION_TIERS).find(t => t.id === tierId);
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
