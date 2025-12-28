import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { db } from '../services/firebaseConfig';
import { doc, getDoc, setDoc, updateDoc, collection, addDoc, query, where, orderBy, limit, getDocs } from 'firebase/firestore';

/**
 * CREDIT SYSTEM CONFIGURATION
 * 
 * Credit Costs:
 * - Voice Call: 3 credits
 * - Chat Session: 1 credit  
 * - Analytics Refresh: 1 credit
 * - Calendar Sync: 0 credits (free)
 * 
 * Subscription Tiers:
 * - Free Trial: 100 credits (14 days)
 * - Starter: $49/mo, 500 credits
 * - Professional: $149/mo, 2,000 credits
 * - Enterprise: $499/mo, 10,000 credits
 */

export const CREDIT_COSTS = {
    VOICE_CALL: 3,
    CHAT_SESSION: 1,
    ANALYTICS_REFRESH: 1,
    CALENDAR_SYNC: 0,
};

export const SUBSCRIPTION_TIERS = {
    FREE_TRIAL: {
        id: 'free_trial',
        name: 'Free Trial',
        price: 0,
        credits: 100,
        duration: 14, // days
        features: [
            '100 credits to test',
            '1 Location',
            'Voice & Chat Scheduling',
            'Basic Analytics',
            'Email Support',
        ],
        limits: {
            locations: 1,
            rolloverCredits: 0,
        }
    },
    STARTER: {
        id: 'starter',
        name: 'Starter',
        price: 49,
        credits: 500,
        features: [
            '500 credits/month',
            '1 Location',
            'Voice & Chat Scheduling',
            'Google Calendar Sync',
            'Basic Analytics',
            'Email Support',
        ],
        limits: {
            locations: 1,
            rolloverCredits: 0,
        }
    },
    PROFESSIONAL: {
        id: 'professional',
        name: 'Professional',
        price: 149,
        credits: 2000,
        popular: true,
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
        limits: {
            locations: 3,
            rolloverCredits: 500,
        }
    },
    ENTERPRISE: {
        id: 'enterprise',
        name: 'Enterprise',
        price: 499,
        credits: 10000,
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
        limits: {
            locations: Infinity,
            rolloverCredits: Infinity,
        }
    }
};

export const CREDIT_PACKS = [
    { id: 'pack_100', credits: 100, price: 15, perCredit: 0.15 },
    { id: 'pack_500', credits: 500, price: 59, perCredit: 0.118 },
    { id: 'pack_1000', credits: 1000, price: 99, perCredit: 0.099 },
];

// Default user account structure
const createDefaultAccount = (userId) => ({
    userId,
    email: '',
    practiceName: '',
    tier: 'free_trial',
    credits: 100,
    creditsUsed: 0,
    monthlyCredits: 100,
    rolloverCredits: 0,
    locations: 1,
    createdAt: new Date().toISOString(),
    trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    currentPeriodStart: new Date().toISOString(),
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    paymentMethod: null,
    stripeCustomerId: null,
});

const CreditContext = createContext(null);

export function CreditProvider({ children }) {
    // Current user state - for demo, using a mock user
    const [userId] = useState('demo_user_' + Math.random().toString(36).substring(7));
    const [account, setAccount] = useState(null);
    const [usageHistory, setUsageHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Initialize or load account
    useEffect(() => {
        const initAccount = async () => {
            try {
                // Try to load from localStorage for demo persistence
                const savedAccount = localStorage.getItem('maya_demo_account');
                if (savedAccount) {
                    const parsed = JSON.parse(savedAccount);
                    setAccount(parsed);

                    // Load usage history from localStorage too
                    const savedHistory = localStorage.getItem('maya_demo_usage');
                    if (savedHistory) {
                        setUsageHistory(JSON.parse(savedHistory));
                    }
                } else {
                    // Create new demo account
                    const newAccount = createDefaultAccount(userId);
                    setAccount(newAccount);
                    localStorage.setItem('maya_demo_account', JSON.stringify(newAccount));
                }
            } catch (err) {
                console.error('Error initializing account:', err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        initAccount();
    }, [userId]);

    // Save account changes to localStorage
    const saveAccount = useCallback((updatedAccount) => {
        setAccount(updatedAccount);
        localStorage.setItem('maya_demo_account', JSON.stringify(updatedAccount));
    }, []);

    // Use credits for an action
    const useCredits = useCallback(async (action, amount, metadata = {}) => {
        if (!account) return { success: false, error: 'No account loaded' };

        if (account.credits < amount) {
            return {
                success: false,
                error: 'Insufficient credits',
                creditsNeeded: amount,
                creditsAvailable: account.credits
            };
        }

        const usageEntry = {
            id: Date.now().toString(36),
            action,
            credits: amount,
            timestamp: new Date().toISOString(),
            ...metadata
        };

        const updatedAccount = {
            ...account,
            credits: account.credits - amount,
            creditsUsed: account.creditsUsed + amount,
        };

        const updatedHistory = [usageEntry, ...usageHistory].slice(0, 100); // Keep last 100

        saveAccount(updatedAccount);
        setUsageHistory(updatedHistory);
        localStorage.setItem('maya_demo_usage', JSON.stringify(updatedHistory));

        return {
            success: true,
            creditsRemaining: updatedAccount.credits,
            usage: usageEntry
        };
    }, [account, usageHistory, saveAccount]);

    // Add credits (from purchase or reload)
    const addCredits = useCallback((amount, source = 'purchase') => {
        if (!account) return { success: false, error: 'No account loaded' };

        const updatedAccount = {
            ...account,
            credits: account.credits + amount,
        };

        const usageEntry = {
            id: Date.now().toString(36),
            action: 'CREDIT_ADDED',
            credits: amount,
            source,
            timestamp: new Date().toISOString(),
        };

        const updatedHistory = [usageEntry, ...usageHistory].slice(0, 100);

        saveAccount(updatedAccount);
        setUsageHistory(updatedHistory);
        localStorage.setItem('maya_demo_usage', JSON.stringify(updatedHistory));

        return { success: true, creditsNew: updatedAccount.credits };
    }, [account, usageHistory, saveAccount]);

    // Upgrade subscription tier
    const upgradeTier = useCallback((newTierId) => {
        if (!account) return { success: false, error: 'No account loaded' };

        const tierKey = Object.keys(SUBSCRIPTION_TIERS).find(
            key => SUBSCRIPTION_TIERS[key].id === newTierId
        );

        if (!tierKey) return { success: false, error: 'Invalid tier' };

        const newTier = SUBSCRIPTION_TIERS[tierKey];

        const updatedAccount = {
            ...account,
            tier: newTierId,
            credits: account.credits + newTier.credits,
            monthlyCredits: newTier.credits,
            locations: newTier.limits.locations,
            currentPeriodStart: new Date().toISOString(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        };

        const usageEntry = {
            id: Date.now().toString(36),
            action: 'TIER_UPGRADED',
            previousTier: account.tier,
            newTier: newTierId,
            creditsAdded: newTier.credits,
            timestamp: new Date().toISOString(),
        };

        const updatedHistory = [usageEntry, ...usageHistory].slice(0, 100);

        saveAccount(updatedAccount);
        setUsageHistory(updatedHistory);
        localStorage.setItem('maya_demo_usage', JSON.stringify(updatedHistory));

        return { success: true, account: updatedAccount };
    }, [account, usageHistory, saveAccount]);

    // Reset demo account
    const resetDemo = useCallback(() => {
        localStorage.removeItem('maya_demo_account');
        localStorage.removeItem('maya_demo_usage');
        const newAccount = createDefaultAccount(userId);
        setAccount(newAccount);
        setUsageHistory([]);
        localStorage.setItem('maya_demo_account', JSON.stringify(newAccount));
        return { success: true };
    }, [userId]);

    // Get current tier info
    const getCurrentTier = useCallback(() => {
        if (!account) return null;
        const tierKey = Object.keys(SUBSCRIPTION_TIERS).find(
            key => SUBSCRIPTION_TIERS[key].id === account.tier
        );
        return tierKey ? SUBSCRIPTION_TIERS[tierKey] : null;
    }, [account]);

    const value = {
        account,
        usageHistory,
        loading,
        error,
        useCredits,
        addCredits,
        upgradeTier,
        resetDemo,
        getCurrentTier,
        CREDIT_COSTS,
        SUBSCRIPTION_TIERS,
        CREDIT_PACKS,
    };

    return (
        <CreditContext.Provider value={value}>
            {children}
        </CreditContext.Provider>
    );
}

export function useCredits() {
    const context = useContext(CreditContext);
    if (!context) {
        throw new Error('useCredits must be used within a CreditProvider');
    }
    return context;
}

export default CreditContext;
