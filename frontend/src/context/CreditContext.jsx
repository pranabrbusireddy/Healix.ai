import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
    SUBSCRIPTION_TIERS,
    CREDIT_PACKS,
    CREDIT_COSTS,
    createBillingAccount,
    getBillingAccount,
    updateBillingAccount,
    useCredits as firebaseUseCredits,
    addCredits as firebaseAddCredits,
    getCreditUsageHistory,
    getTransactionHistory,
    isTrialExpired,
    getTierById
} from '../services/billingService';
import {
    createSubscriptionCheckout,
    createCreditPackCheckout,
    redirectToCheckoutUrl,
    createCustomerPortalSession,
    verifyCheckoutSession
} from '../services/stripeService';

// Re-export configurations
export { SUBSCRIPTION_TIERS, CREDIT_PACKS, CREDIT_COSTS };

const CreditContext = createContext(null);

export function CreditProvider({ children }) {
    // User state - for demo, using localStorage or a mock user
    // In production, this would come from Firebase Auth
    const [userId, setUserId] = useState(null);
    const [email, setEmail] = useState('');
    const [account, setAccount] = useState(null);
    const [usageHistory, setUsageHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [checkoutLoading, setCheckoutLoading] = useState(false);

    // Initialize user and account
    useEffect(() => {
        const initAccount = async () => {
            try {
                // Get or create user ID from localStorage (demo mode)
                let storedUserId = localStorage.getItem('maya_user_id');
                let storedEmail = localStorage.getItem('maya_user_email');

                if (!storedUserId) {
                    storedUserId = 'user_' + Date.now() + '_' + Math.random().toString(36).substring(7);
                    localStorage.setItem('maya_user_id', storedUserId);
                }

                if (!storedEmail) {
                    storedEmail = 'demo@mayadental.ai';
                    localStorage.setItem('maya_user_email', storedEmail);
                }

                setUserId(storedUserId);
                setEmail(storedEmail);

                // Try to get existing account from Firebase
                let accountData = await getBillingAccount(storedUserId);

                if (!accountData) {
                    // Create new account in Firebase
                    accountData = await createBillingAccount(storedUserId, storedEmail);
                }

                setAccount(accountData);

                // Load usage history
                const history = await getCreditUsageHistory(storedUserId, 100);
                setUsageHistory(history);

                // Check for successful checkout redirect
                const urlParams = new URLSearchParams(window.location.search);
                const sessionId = urlParams.get('session_id');
                const success = urlParams.get('success');
                const credits = urlParams.get('credits');

                if (success === 'true' && sessionId) {
                    // Verify the checkout session
                    try {
                        await verifyCheckoutSession(sessionId);
                        // Refresh account data
                        accountData = await getBillingAccount(storedUserId);
                        setAccount(accountData);

                        // If credits were added, show a message
                        if (credits) {
                            console.log(`Successfully added ${credits} credits!`);
                        }
                    } catch (err) {
                        console.error('Failed to verify checkout session:', err);
                    }

                    // Clean up URL
                    window.history.replaceState({}, '', window.location.pathname);
                }
            } catch (err) {
                console.error('Error initializing account:', err);
                setError(err.message);

                // Fallback to localStorage-based account for demo
                const savedAccount = localStorage.getItem('maya_demo_account');
                if (savedAccount) {
                    setAccount(JSON.parse(savedAccount));
                } else {
                    const fallbackAccount = createFallbackAccount(userId || 'demo_user');
                    setAccount(fallbackAccount);
                    localStorage.setItem('maya_demo_account', JSON.stringify(fallbackAccount));
                }
            } finally {
                setLoading(false);
            }
        };

        initAccount();
    }, []);

    // Create fallback account for offline/demo mode
    const createFallbackAccount = (uid) => ({
        userId: uid,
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

    // Save account changes (local fallback)
    const saveAccountLocal = useCallback((updatedAccount) => {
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

        try {
            // Try Firebase first
            const result = await firebaseUseCredits(userId, action, amount, metadata);

            if (result.success) {
                // Update local state
                const updatedAccount = {
                    ...account,
                    credits: result.creditsRemaining,
                    creditsUsed: account.creditsUsed + amount,
                };
                setAccount(updatedAccount);

                const usageEntry = {
                    id: Date.now().toString(36),
                    action,
                    credits: amount,
                    timestamp: new Date().toISOString(),
                    ...metadata
                };
                setUsageHistory(prev => [usageEntry, ...prev].slice(0, 100));

                return result;
            }

            throw new Error(result.error);
        } catch (err) {
            // Fallback to local operation
            console.warn('Firebase credit usage failed, using local fallback:', err);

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

            const updatedHistory = [usageEntry, ...usageHistory].slice(0, 100);

            saveAccountLocal(updatedAccount);
            setUsageHistory(updatedHistory);
            localStorage.setItem('maya_demo_usage', JSON.stringify(updatedHistory));

            return {
                success: true,
                creditsRemaining: updatedAccount.credits,
                usage: usageEntry
            };
        }
    }, [account, userId, usageHistory, saveAccountLocal]);

    // Add credits (from purchase or promo)
    const addCredits = useCallback(async (amount, source = 'purchase') => {
        if (!account) return { success: false, error: 'No account loaded' };

        try {
            await firebaseAddCredits(userId, amount, source);

            const updatedAccount = {
                ...account,
                credits: account.credits + amount,
            };
            setAccount(updatedAccount);

            const usageEntry = {
                id: Date.now().toString(36),
                action: 'CREDIT_ADDED',
                credits: amount,
                source,
                timestamp: new Date().toISOString(),
            };
            setUsageHistory(prev => [usageEntry, ...prev].slice(0, 100));

            return { success: true, creditsNew: updatedAccount.credits };
        } catch (err) {
            // Fallback to local
            console.warn('Firebase add credits failed, using local fallback:', err);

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

            saveAccountLocal(updatedAccount);
            setUsageHistory(updatedHistory);
            localStorage.setItem('maya_demo_usage', JSON.stringify(updatedHistory));

            return { success: true, creditsNew: updatedAccount.credits };
        }
    }, [account, userId, usageHistory, saveAccountLocal]);

    // Purchase subscription via Stripe
    const purchaseSubscription = useCallback(async (tierId) => {
        if (!userId || !email) {
            return { success: false, error: 'User not authenticated' };
        }

        setCheckoutLoading(true);

        try {
            const { url } = await createSubscriptionCheckout(userId, tierId, email);
            redirectToCheckoutUrl(url);
            return { success: true };
        } catch (err) {
            console.error('Subscription purchase error:', err);
            setCheckoutLoading(false);
            return { success: false, error: err.message };
        }
    }, [userId, email]);

    // Purchase credit pack via Stripe
    const purchaseCreditPack = useCallback(async (packId) => {
        if (!userId || !email) {
            return { success: false, error: 'User not authenticated' };
        }

        setCheckoutLoading(true);

        try {
            const { url } = await createCreditPackCheckout(userId, packId, email);
            redirectToCheckoutUrl(url);
            return { success: true };
        } catch (err) {
            console.error('Credit pack purchase error:', err);
            setCheckoutLoading(false);
            return { success: false, error: err.message };
        }
    }, [userId, email]);

    // Open Stripe customer portal
    const openCustomerPortal = useCallback(async () => {
        if (!userId) {
            return { success: false, error: 'User not authenticated' };
        }

        try {
            const url = await createCustomerPortalSession(userId);
            window.location.href = url;
            return { success: true };
        } catch (err) {
            console.error('Portal error:', err);
            return { success: false, error: err.message };
        }
    }, [userId]);

    // Upgrade tier (demo mode - instant upgrade)
    const upgradeTier = useCallback(async (newTierId) => {
        if (!account) return { success: false, error: 'No account loaded' };

        const tier = getTierById(newTierId);
        if (!tier) return { success: false, error: 'Invalid tier' };

        // For demo: instant upgrade without payment
        const updatedAccount = {
            ...account,
            tier: newTierId,
            credits: account.credits + tier.credits,
            monthlyCredits: tier.credits,
            locations: tier.limits.locations,
            currentPeriodStart: new Date().toISOString(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        };

        try {
            await updateBillingAccount(userId, {
                tier: newTierId,
                credits: updatedAccount.credits,
                monthlyCredits: tier.credits,
                locations: tier.limits.locations,
                currentPeriodStart: updatedAccount.currentPeriodStart,
                currentPeriodEnd: updatedAccount.currentPeriodEnd,
            });
        } catch (err) {
            console.warn('Firebase update failed, using local fallback:', err);
        }

        setAccount(updatedAccount);
        saveAccountLocal(updatedAccount);

        const usageEntry = {
            id: Date.now().toString(36),
            action: 'TIER_UPGRADED',
            previousTier: account.tier,
            newTier: newTierId,
            creditsAdded: tier.credits,
            timestamp: new Date().toISOString(),
        };

        setUsageHistory(prev => [usageEntry, ...prev].slice(0, 100));

        return { success: true, account: updatedAccount };
    }, [account, userId, saveAccountLocal]);

    // Reset demo account
    const resetDemo = useCallback(() => {
        localStorage.removeItem('maya_demo_account');
        localStorage.removeItem('maya_demo_usage');
        localStorage.removeItem('maya_user_id');
        localStorage.removeItem('maya_user_email');

        const newUserId = 'user_' + Date.now() + '_' + Math.random().toString(36).substring(7);
        const newAccount = createFallbackAccount(newUserId);

        setUserId(newUserId);
        setAccount(newAccount);
        setUsageHistory([]);

        localStorage.setItem('maya_user_id', newUserId);
        localStorage.setItem('maya_demo_account', JSON.stringify(newAccount));

        return { success: true };
    }, []);

    // Set user email (for demo purposes)
    const setUserEmail = useCallback((newEmail) => {
        setEmail(newEmail);
        localStorage.setItem('maya_user_email', newEmail);

        if (account) {
            const updatedAccount = { ...account, email: newEmail };
            setAccount(updatedAccount);
            saveAccountLocal(updatedAccount);
        }
    }, [account, saveAccountLocal]);

    // Get current tier info
    const getCurrentTier = useCallback(() => {
        if (!account) return null;
        return getTierById(account.tier);
    }, [account]);

    // Check if trial expired
    const checkTrialExpired = useCallback(() => {
        if (!account) return false;
        return isTrialExpired(account);
    }, [account]);

    const value = {
        // State
        account,
        userId,
        email,
        usageHistory,
        loading,
        error,
        checkoutLoading,

        // Actions
        useCredits,
        addCredits,
        upgradeTier,
        purchaseSubscription,
        purchaseCreditPack,
        openCustomerPortal,
        resetDemo,
        setUserEmail,

        // Utilities
        getCurrentTier,
        checkTrialExpired,

        // Config (for backwards compatibility)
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

export function useCreditsContext() {
    const context = useContext(CreditContext);
    if (!context) {
        throw new Error('useCreditsContext must be used within a CreditProvider');
    }
    return context;
}

// Backwards compatible alias
export const useCredits = useCreditsContext;

export default CreditContext;
