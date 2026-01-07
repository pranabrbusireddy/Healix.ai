import { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useCredits, SUBSCRIPTION_TIERS, CREDIT_PACKS, CREDIT_COSTS } from '../context/CreditContext';
import {
    Coins, TrendingUp, Phone, MessageSquare, BarChart3,
    CreditCard, Check, RefreshCw, Calendar, Settings,
    AlertCircle, Gift, ExternalLink, Loader2
} from 'lucide-react';

export default function CreditDashboard() {
    const { theme } = useTheme();
    const {
        account,
        email,
        usageHistory,
        loading,
        checkoutLoading,
        useCredits: consumeCredits,
        addCredits,
        upgradeTier,
        purchaseSubscription,
        purchaseCreditPack,
        openCustomerPortal,
        resetDemo,
        getCurrentTier,
        checkTrialExpired
    } = useCredits();

    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [showBuyCreditsModal, setShowBuyCreditsModal] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [message, setMessage] = useState(null);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: theme.bgPrimary }}>
                <div className="flex items-center gap-3" style={{ color: theme.textMuted }}>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Loading account...
                </div>
            </div>
        );
    }

    const currentTier = getCurrentTier();
    const creditPercentage = account ? Math.round((account.credits / account.monthlyCredits) * 100) : 0;
    const trialExpired = checkTrialExpired();
    const daysUntilRenewal = account?.currentPeriodEnd
        ? Math.ceil((new Date(account.currentPeriodEnd) - new Date()) / (1000 * 60 * 60 * 24))
        : 0;

    // Simulate using credits
    const simulateAction = async (action) => {
        setProcessing(true);
        setMessage(null);

        const creditCost = CREDIT_COSTS[action];
        const result = await consumeCredits(action, creditCost, { simulated: true });

        if (result.success) {
            setMessage({ type: 'success', text: `Used ${creditCost} credits for ${action.replace('_', ' ').toLowerCase()}` });
        } else {
            setMessage({ type: 'error', text: result.error });
        }

        setProcessing(false);
    };

    // Handle Stripe subscription upgrade
    const handleUpgrade = async (tierId) => {
        setProcessing(true);
        setMessage(null);

        try {
            // Try Stripe checkout first
            const result = await purchaseSubscription(tierId);

            if (!result.success) {
                // Fallback to demo mode
                const demoResult = await upgradeTier(tierId);
                if (demoResult.success) {
                    setMessage({ type: 'success', text: `Demo upgraded to ${tierId}! Credits added.` });
                    setShowUpgradeModal(false);
                } else {
                    setMessage({ type: 'error', text: demoResult.error || 'Upgrade failed' });
                }
            }
            // If Stripe succeeds, user will be redirected
        } catch (err) {
            setMessage({ type: 'error', text: 'Upgrade failed. Please try again.' });
        }

        setProcessing(false);
    };

    // Handle Stripe credit pack purchase
    const handleBuyCredits = async (pack) => {
        setProcessing(true);
        setMessage(null);

        try {
            // Try Stripe checkout first
            const result = await purchaseCreditPack(pack.id);

            if (!result.success) {
                // Fallback to demo mode
                const demoResult = await addCredits(pack.credits, `pack_${pack.credits}`);
                if (demoResult.success) {
                    setMessage({ type: 'success', text: `Demo: Added ${pack.credits} credits!` });
                    setShowBuyCreditsModal(false);
                }
            }
            // If Stripe succeeds, user will be redirected
        } catch (err) {
            setMessage({ type: 'error', text: 'Purchase failed. Please try again.' });
        }

        setProcessing(false);
    };

    // Handle customer portal
    const handleManageSubscription = async () => {
        setProcessing(true);
        try {
            await openCustomerPortal();
        } catch (err) {
            setMessage({ type: 'error', text: 'Could not open billing portal.' });
        }
        setProcessing(false);
    };

    const isLoading = processing || checkoutLoading;

    return (
        <div className="min-h-screen py-8 px-4 animate-fade-in" style={{ backgroundColor: theme.bgPrimary }}>
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 animate-slide-down">
                    <div>
                        <h1 className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>Credit Dashboard</h1>
                        <p className="text-sm" style={{ color: theme.textMuted }}>
                            {email && email !== 'demo@mayadental.ai' ? email : 'Demo account'} - Track usage and manage your subscription
                        </p>
                    </div>
                    <div className="flex gap-2">
                        {account?.stripeSubscriptionId && (
                            <button
                                onClick={handleManageSubscription}
                                disabled={isLoading}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50"
                                style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}
                            >
                                <Settings className="w-3 h-3" />
                                Manage Billing
                            </button>
                        )}
                        <button
                            onClick={resetDemo}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-300 hover:scale-105 active:scale-95"
                            style={{ backgroundColor: `${theme.textPrimary}05`, color: theme.textMuted, border: `1px solid ${theme.border}` }}
                        >
                            <RefreshCw className="w-3 h-3" />
                            Reset Demo
                        </button>
                    </div>
                </div>

                {/* Trial Expired Warning */}
                {trialExpired && account?.tier === 'free_trial' && (
                    <div
                        className="mb-6 p-4 rounded-xl flex items-center gap-3 animate-slide-up"
                        style={{ backgroundColor: theme.warningBg, border: `1px solid ${theme.warning}` }}
                    >
                        <AlertCircle className="w-5 h-5" style={{ color: theme.warning }} />
                        <div className="flex-1">
                            <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                Your free trial has expired
                            </p>
                            <p className="text-xs" style={{ color: theme.textMuted }}>
                                Upgrade now to continue using Maya AI
                            </p>
                        </div>
                        <button
                            onClick={() => setShowUpgradeModal(true)}
                            className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105"
                            style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}
                        >
                            Upgrade Now
                        </button>
                    </div>
                )}

                {/* Message Banner */}
                <div className={`overflow-hidden transition-all duration-300 ${message ? 'max-h-20 opacity-100 mb-6' : 'max-h-0 opacity-0'}`}>
                    {message && (
                        <div
                            className="p-3 rounded-xl text-sm flex items-center gap-2 animate-slide-up"
                            style={{
                                backgroundColor: message.type === 'success' ? theme.successBg : theme.errorBg,
                                color: message.type === 'success' ? theme.success : theme.error
                            }}
                        >
                            {message.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            {message.text}
                            <button onClick={() => setMessage(null)} className="ml-auto">×</button>
                        </div>
                    )}
                </div>

                {/* Current Plan & Credits */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 stagger-children">
                    {/* Current Plan */}
                    <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>Current Plan</span>
                            <span
                                className="text-xs px-2 py-0.5 rounded-md"
                                style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}
                            >
                                {currentTier?.name}
                            </span>
                        </div>
                        <p className="text-2xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                            ${currentTier?.price || 0}
                            <span className="text-sm font-normal" style={{ color: theme.textMuted }}>/mo</span>
                        </p>
                        <button
                            onClick={() => setShowUpgradeModal(true)}
                            disabled={isLoading}
                            className="mt-3 w-full py-2.5 rounded-xl text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                            style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse, boxShadow: `0 4px 12px ${theme.accentPrimary}40` }}
                        >
                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                            Upgrade Plan
                        </button>
                    </div>

                    {/* Credit Balance */}
                    <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>Credits</span>
                            <Coins className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                        </div>
                        <p className="text-3xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                            {account?.credits?.toLocaleString() || 0}
                        </p>
                        <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: theme.border }}>
                                <div
                                    className="h-full rounded-full transition-all duration-500"
                                    style={{
                                        width: `${Math.min(creditPercentage, 100)}%`,
                                        backgroundColor: creditPercentage < 20 ? theme.error : creditPercentage < 50 ? theme.warning : theme.success
                                    }}
                                />
                            </div>
                            <span className="text-xs" style={{ color: theme.textMuted }}>{creditPercentage}%</span>
                        </div>
                        <button
                            onClick={() => setShowBuyCreditsModal(true)}
                            disabled={isLoading}
                            className="mt-3 w-full py-2.5 rounded-xl text-sm font-medium border transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                            style={{ color: theme.textPrimary, borderColor: theme.border }}
                        >
                            Buy More Credits
                        </button>
                    </div>

                    {/* Usage This Period */}
                    <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>Used This Period</span>
                            <TrendingUp className="w-4 h-4" style={{ color: theme.warning }} />
                        </div>
                        <p className="text-3xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                            {account?.creditsUsed?.toLocaleString() || 0}
                        </p>
                        <p className="text-xs" style={{ color: theme.textMuted }}>
                            of {account?.monthlyCredits?.toLocaleString() || 0} monthly credits
                        </p>
                    </div>

                    {/* Next Renewal */}
                    <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                {account?.tier === 'free_trial' ? 'Trial Ends' : 'Renews In'}
                            </span>
                            <Calendar className="w-4 h-4" style={{ color: theme.textMuted }} />
                        </div>
                        <p className="text-3xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                            {daysUntilRenewal}
                        </p>
                        <p className="text-xs" style={{ color: theme.textMuted }}>
                            days
                        </p>
                    </div>
                </div>

                {/* Simulate Actions */}
                <div className="rounded-xl border p-5 mb-6 animate-slide-up" style={{ backgroundColor: theme.bgCard, borderColor: theme.border, animationDelay: '0.2s' }}>
                    <h3 className="text-sm font-semibold mb-4" style={{ color: theme.textPrimary }}>Simulate Credit Usage</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <button
                            onClick={() => simulateAction('VOICE_CALL')}
                            disabled={isLoading || account?.credits < CREDIT_COSTS.VOICE_CALL}
                            className="group flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-300 disabled:opacity-50 hover:scale-105 hover:-translate-y-0.5 active:scale-[0.98]"
                            style={{ borderColor: theme.border, backgroundColor: `${theme.textPrimary}03` }}
                        >
                            <Phone className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" style={{ color: theme.accentPrimary }} />
                            <span className="text-xs font-medium" style={{ color: theme.textPrimary }}>Voice Call</span>
                            <span className="text-xs" style={{ color: theme.textMuted }}>3 credits</span>
                        </button>

                        <button
                            onClick={() => simulateAction('CHAT_SESSION')}
                            disabled={isLoading || account?.credits < CREDIT_COSTS.CHAT_SESSION}
                            className="group flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-300 disabled:opacity-50 hover:scale-105 hover:-translate-y-0.5 active:scale-[0.98]"
                            style={{ borderColor: theme.border, backgroundColor: `${theme.textPrimary}03` }}
                        >
                            <MessageSquare className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" style={{ color: theme.accentPrimary }} />
                            <span className="text-xs font-medium" style={{ color: theme.textPrimary }}>Chat Session</span>
                            <span className="text-xs" style={{ color: theme.textMuted }}>1 credit</span>
                        </button>

                        <button
                            onClick={() => simulateAction('ANALYTICS_REFRESH')}
                            disabled={isLoading || account?.credits < CREDIT_COSTS.ANALYTICS_REFRESH}
                            className="group flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-300 disabled:opacity-50 hover:scale-105 hover:-translate-y-0.5 active:scale-[0.98]"
                            style={{ borderColor: theme.border, backgroundColor: `${theme.textPrimary}03` }}
                        >
                            <BarChart3 className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" style={{ color: theme.accentPrimary }} />
                            <span className="text-xs font-medium" style={{ color: theme.textPrimary }}>Analytics</span>
                            <span className="text-xs" style={{ color: theme.textMuted }}>1 credit</span>
                        </button>

                        <button
                            onClick={() => addCredits(50, 'bonus')}
                            disabled={isLoading}
                            className="group flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-300 disabled:opacity-50 hover:scale-105 hover:-translate-y-0.5 active:scale-[0.98]"
                            style={{ borderColor: theme.border, backgroundColor: `${theme.successBg}` }}
                        >
                            <Gift className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" style={{ color: theme.success }} />
                            <span className="text-xs font-medium" style={{ color: theme.textPrimary }}>Add 50 Free</span>
                            <span className="text-xs" style={{ color: theme.success }}>Demo bonus</span>
                        </button>
                    </div>
                </div>

                {/* Usage History */}
                <div className="rounded-xl border p-5 animate-slide-up" style={{ backgroundColor: theme.bgCard, borderColor: theme.border, animationDelay: '0.3s' }}>
                    <h3 className="text-sm font-semibold mb-4" style={{ color: theme.textPrimary }}>Recent Activity</h3>
                    {usageHistory.length === 0 ? (
                        <p className="text-sm text-center py-6" style={{ color: theme.textMuted }}>
                            No activity yet. Try simulating some actions above.
                        </p>
                    ) : (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {usageHistory.slice(0, 20).map((entry) => (
                                <div
                                    key={entry.id}
                                    className="flex items-center justify-between py-2 border-b transition-all hover:bg-opacity-50"
                                    style={{ borderColor: theme.border }}
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="w-8 h-8 rounded-lg flex items-center justify-center"
                                            style={{
                                                backgroundColor: entry.action.includes('ADDED') || entry.action.includes('UPGRADED')
                                                    ? theme.successBg
                                                    : `${theme.accentPrimary}15`
                                            }}
                                        >
                                            {entry.action === 'VOICE_CALL' && <Phone className="w-4 h-4" style={{ color: theme.accentPrimary }} />}
                                            {entry.action === 'CHAT_SESSION' && <MessageSquare className="w-4 h-4" style={{ color: theme.accentPrimary }} />}
                                            {entry.action === 'ANALYTICS_REFRESH' && <BarChart3 className="w-4 h-4" style={{ color: theme.accentPrimary }} />}
                                            {entry.action === 'CREDIT_ADDED' && <Coins className="w-4 h-4" style={{ color: theme.success }} />}
                                            {entry.action === 'TIER_UPGRADED' && <TrendingUp className="w-4 h-4" style={{ color: theme.success }} />}
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                                {entry.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                                            </p>
                                            <p className="text-xs" style={{ color: theme.textMuted }}>
                                                {new Date(entry.timestamp).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                    <span
                                        className="text-sm font-medium"
                                        style={{
                                            color: entry.action.includes('ADDED') || entry.action.includes('UPGRADED')
                                                ? theme.success
                                                : theme.textPrimary
                                        }}
                                    >
                                        {entry.action.includes('ADDED') || entry.action.includes('UPGRADED') ? '+' : '-'}{entry.credits || entry.creditsAdded}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Upgrade Modal */}
                {showUpgradeModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-modal-backdrop">
                        <div
                            className="w-full max-w-3xl rounded-2xl p-6 max-h-[90vh] overflow-y-auto animate-modal-content"
                            style={{ backgroundColor: theme.bgCard }}
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-semibold" style={{ color: theme.textPrimary }}>Upgrade Your Plan</h2>
                                <button
                                    onClick={() => setShowUpgradeModal(false)}
                                    className="text-2xl leading-none transition-transform hover:scale-110"
                                    style={{ color: theme.textMuted }}
                                >×</button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {Object.values(SUBSCRIPTION_TIERS).filter(t => t.id !== 'free_trial').map((tier) => (
                                    <div
                                        key={tier.id}
                                        className={`rounded-xl border p-4 transition-all hover:scale-[1.02] ${tier.popular ? 'ring-2' : ''}`}
                                        style={{
                                            borderColor: tier.popular ? theme.accentPrimary : theme.border,
                                            ringColor: tier.popular ? theme.accentPrimary : 'transparent'
                                        }}
                                    >
                                        {tier.popular && (
                                            <span
                                                className="inline-block text-xs px-2 py-0.5 rounded mb-2"
                                                style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}
                                            >
                                                Best Value
                                            </span>
                                        )}
                                        <h3 className="font-semibold" style={{ color: theme.textPrimary }}>{tier.name}</h3>
                                        <p className="text-2xl font-bold mt-2" style={{ color: theme.textPrimary }}>
                                            ${tier.price}<span className="text-sm font-normal" style={{ color: theme.textMuted }}>/mo</span>
                                        </p>
                                        <p className="text-xs mt-1 mb-3" style={{ color: theme.accentPrimary }}>
                                            {tier.credits.toLocaleString()} credits
                                        </p>
                                        <ul className="space-y-1 mb-4">
                                            {tier.features.slice(0, 5).map((f, i) => (
                                                <li key={i} className="flex items-center gap-2 text-xs" style={{ color: theme.textSecondary }}>
                                                    <Check className="w-3 h-3" style={{ color: theme.success }} /> {f}
                                                </li>
                                            ))}
                                        </ul>
                                        <button
                                            onClick={() => handleUpgrade(tier.id)}
                                            disabled={isLoading || account?.tier === tier.id}
                                            className="w-full py-2 rounded-lg text-sm font-medium disabled:opacity-50 transition-all hover:scale-105 flex items-center justify-center gap-2"
                                            style={{
                                                backgroundColor: tier.popular ? theme.accentPrimary : 'transparent',
                                                color: tier.popular ? theme.textInverse : theme.textPrimary,
                                                border: tier.popular ? 'none' : `1px solid ${theme.border}`
                                            }}
                                        >
                                            {isLoading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : account?.tier === tier.id ? (
                                                'Current Plan'
                                            ) : (
                                                <>
                                                    <CreditCard className="w-4 h-4" />
                                                    Select Plan
                                                </>
                                            )}
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <p className="text-xs text-center mt-4" style={{ color: theme.textMuted }}>
                                Secure checkout powered by Stripe. Demo mode available for testing.
                            </p>
                        </div>
                    </div>
                )}

                {/* Buy Credits Modal */}
                {showBuyCreditsModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-modal-backdrop">
                        <div
                            className="w-full max-w-md rounded-2xl p-6 animate-modal-content"
                            style={{ backgroundColor: theme.bgCard }}
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-semibold" style={{ color: theme.textPrimary }}>Buy Credit Pack</h2>
                                <button
                                    onClick={() => setShowBuyCreditsModal(false)}
                                    className="text-2xl leading-none transition-transform hover:scale-110"
                                    style={{ color: theme.textMuted }}
                                >×</button>
                            </div>

                            <div className="space-y-3">
                                {CREDIT_PACKS.map((pack) => (
                                    <button
                                        key={pack.id}
                                        onClick={() => handleBuyCredits(pack)}
                                        disabled={isLoading}
                                        className="w-full flex items-center justify-between p-4 rounded-xl border transition-all disabled:opacity-50 hover:scale-[1.02] hover:-translate-y-0.5"
                                        style={{ borderColor: theme.border }}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div
                                                className="w-10 h-10 rounded-lg flex items-center justify-center"
                                                style={{ backgroundColor: `${theme.accentPrimary}15` }}
                                            >
                                                <Coins className="w-5 h-5" style={{ color: theme.accentPrimary }} />
                                            </div>
                                            <div className="text-left">
                                                <p className="font-semibold" style={{ color: theme.textPrimary }}>{pack.credits} Credits</p>
                                                <p className="text-xs" style={{ color: theme.textMuted }}>${pack.perCredit.toFixed(2)} per credit</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-lg font-bold" style={{ color: theme.accentPrimary }}>${pack.price}</span>
                                            {isLoading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" style={{ color: theme.textMuted }} />
                                            ) : (
                                                <ExternalLink className="w-4 h-4" style={{ color: theme.textMuted }} />
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>

                            <p className="text-xs text-center mt-4" style={{ color: theme.textMuted }}>
                                Secure checkout powered by Stripe. Credits are added instantly.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
