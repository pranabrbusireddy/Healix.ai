import { useState } from 'react';
import { Check, X, Zap, Building2, Crown, Phone, MessageSquare, BarChart3, Calendar, Star, Shield, Sparkles, Loader2, CreditCard, Mail } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useCredits, SUBSCRIPTION_TIERS, CREDIT_PACKS } from '../context/CreditContext';

/**
 * PRICING PAGE
 *
 * Features:
 * - Subscription tier cards with Stripe checkout
 * - Credit pack purchases
 * - Competitor comparison table
 * - Enterprise features showcase
 * - Email capture for checkout
 */

const COMPETITOR_COMPARISON = [
    { feature: 'Voice AI Scheduling', maya: true, legacy: false, basic: false, enterprise: true },
    { feature: 'Chat AI Scheduling', maya: true, legacy: true, basic: true, enterprise: true },
    { feature: 'Pay-Per-Use Pricing', maya: true, legacy: false, basic: false, enterprise: false },
    { feature: 'Google Calendar Sync', maya: true, legacy: true, basic: false, enterprise: true },
    { feature: 'Dentrix Integration', maya: true, legacy: true, basic: true, enterprise: true },
    { feature: 'Multi-Location Support', maya: true, legacy: true, basic: false, enterprise: true },
    { feature: 'Advanced Predictions', maya: true, legacy: false, basic: false, enterprise: false },
    { feature: 'Typical Starting Price', maya: '$49/mo', legacy: '$200-300/mo', basic: '$150-250/mo', enterprise: '$400+/mo' },
];

const ENTERPRISE_EXCLUSIVE = [
    {
        icon: Shield,
        title: 'HIPAA BAA Included',
        description: 'Business Associate Agreement included at no extra cost'
    },
    {
        icon: Sparkles,
        title: 'Custom AI Training',
        description: 'Train Maya on your practice\'s specific terminology and workflows'
    },
    {
        icon: Phone,
        title: 'White-Glove Onboarding',
        description: 'Dedicated team to migrate your existing workflows'
    },
    {
        icon: Star,
        title: 'SLA Guarantee',
        description: '99.99% uptime with financial penalty for breaches'
    }
];

export default function PricingPage({ setView }) {
    const { theme } = useTheme();
    const {
        account,
        email,
        setUserEmail,
        purchaseSubscription,
        purchaseCreditPack,
        upgradeTier,
        checkoutLoading
    } = useCredits();

    const [showComparison, setShowComparison] = useState(false);
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [pendingPurchase, setPendingPurchase] = useState(null);
    const [emailInput, setEmailInput] = useState(email || '');
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState('');

    const tiers = Object.values(SUBSCRIPTION_TIERS).filter(t => t.id !== 'free_trial');

    const handlePurchaseClick = (type, id) => {
        // Check if email is set
        if (!email || email === 'demo@mayadental.ai') {
            setPendingPurchase({ type, id });
            setShowEmailModal(true);
            return;
        }

        // Proceed with purchase
        processPurchase(type, id);
    };

    const processPurchase = async (type, id) => {
        setProcessing(true);
        setError('');

        try {
            if (type === 'subscription') {
                // Use Stripe checkout for real payments
                const result = await purchaseSubscription(id);
                if (!result.success) {
                    // Fallback to demo upgrade if Stripe fails
                    console.warn('Stripe checkout failed, using demo upgrade');
                    await upgradeTier(id);
                }
            } else if (type === 'credits') {
                const result = await purchaseCreditPack(id);
                if (!result.success) {
                    // Show error
                    setError(result.error || 'Purchase failed');
                }
            }
        } catch (err) {
            console.error('Purchase error:', err);
            setError('Failed to process purchase. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    const handleEmailSubmit = () => {
        if (!emailInput || !emailInput.includes('@')) {
            setError('Please enter a valid email address');
            return;
        }

        setUserEmail(emailInput);
        setShowEmailModal(false);

        if (pendingPurchase) {
            processPurchase(pendingPurchase.type, pendingPurchase.id);
            setPendingPurchase(null);
        }
    };

    const isLoading = processing || checkoutLoading;

    return (
        <div className="min-h-screen py-12 px-4 animate-fade-in" style={{ backgroundColor: theme.bgPrimary }}>
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="text-center mb-10 animate-slide-down">
                    <span
                        className="inline-block px-3 py-1.5 text-xs font-medium rounded-full mb-4 transition-transform duration-300 hover:scale-105"
                        style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}
                    >
                        Credit-Based Pricing
                    </span>
                    <h1 className="text-3xl md:text-4xl font-semibold mb-3" style={{ color: theme.textPrimary }}>
                        Pay for What You Use
                    </h1>
                    <p className="text-sm max-w-xl mx-auto" style={{ color: theme.textSecondary }}>
                        Simple, transparent pricing. 50-70% more affordable than traditional dental scheduling solutions.
                    </p>
                </div>

                {/* Error Display */}
                {error && (
                    <div
                        className="max-w-md mx-auto mb-6 p-4 rounded-xl text-center"
                        style={{ backgroundColor: theme.errorBg, color: theme.error }}
                    >
                        {error}
                        <button
                            onClick={() => setError('')}
                            className="ml-2 underline"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Credit Explanation */}
                <div
                    className="rounded-xl border p-5 mb-8 animate-slide-up"
                    style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
                >
                    <h3 className="text-sm font-semibold mb-4" style={{ color: theme.textPrimary }}>
                        How Credits Work
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 stagger-children">
                        <div className="flex items-center gap-3 p-2 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-110" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                                <Phone className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                            </div>
                            <div>
                                <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Voice Call</p>
                                <p className="text-xs" style={{ color: theme.textMuted }}>3 credits</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-2 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-110" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                                <MessageSquare className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                            </div>
                            <div>
                                <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Chat Session</p>
                                <p className="text-xs" style={{ color: theme.textMuted }}>1 credit</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-2 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-110" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                                <BarChart3 className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                            </div>
                            <div>
                                <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Analytics</p>
                                <p className="text-xs" style={{ color: theme.textMuted }}>1 credit</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-2 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-110" style={{ backgroundColor: theme.successBg }}>
                                <Calendar className="w-4 h-4" style={{ color: theme.success }} />
                            </div>
                            <div>
                                <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Calendar Sync</p>
                                <p className="text-xs" style={{ color: theme.success }}>Free</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Pricing Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
                    {tiers.map((tier, idx) => {
                        const Icon = tier.id === 'starter' ? Zap : tier.id === 'professional' ? Building2 : Crown;
                        const isCurrentTier = account?.tier === tier.id;

                        return (
                            <div
                                key={tier.id}
                                className={`relative rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1 animate-slide-up ${tier.popular ? 'scale-[1.02] hover:scale-[1.03]' : 'hover:scale-[1.01]'}`}
                                style={{
                                    backgroundColor: theme.bgCard,
                                    borderColor: tier.popular ? theme.accentPrimary : theme.border,
                                    boxShadow: tier.popular ? `0 8px 40px ${theme.accentPrimary}15` : 'none',
                                    animationDelay: `${idx * 100}ms`
                                }}
                            >
                                {tier.popular && (
                                    <div
                                        className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 text-xs font-medium rounded-full animate-bounce-subtle"
                                        style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}
                                    >
                                        Best Value
                                    </div>
                                )}

                                <div className="flex items-center gap-3 mb-4">
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-110"
                                        style={{ backgroundColor: `${theme.accentPrimary}15` }}
                                    >
                                        <Icon className="w-5 h-5" style={{ color: theme.accentPrimary }} />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold" style={{ color: theme.textPrimary }}>{tier.name}</h3>
                                        {isCurrentTier && (
                                            <span className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: theme.successBg, color: theme.success }}>
                                                Current Plan
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="mb-2">
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-3xl font-bold" style={{ color: theme.textPrimary }}>${tier.price}</span>
                                        <span className="text-sm" style={{ color: theme.textMuted }}>/mo</span>
                                    </div>
                                    <p className="text-xs mt-1" style={{ color: theme.accentPrimary }}>
                                        {tier.credits.toLocaleString()} credits included
                                    </p>
                                </div>

                                <p className="text-xs mb-4 pb-4 border-b" style={{ color: theme.textMuted, borderColor: theme.border }}>
                                    ~{Math.round(tier.credits / 3).toLocaleString()} voice calls or {tier.credits.toLocaleString()} chats
                                </p>

                                <button
                                    onClick={() => !isCurrentTier && !isLoading && handlePurchaseClick('subscription', tier.id)}
                                    disabled={isCurrentTier || isLoading}
                                    className="w-full py-2.5 rounded-xl font-medium text-sm mb-4 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    style={{
                                        backgroundColor: tier.popular ? theme.accentPrimary : 'transparent',
                                        color: tier.popular ? theme.textInverse : theme.textPrimary,
                                        border: tier.popular ? 'none' : `1px solid ${theme.border}`,
                                        boxShadow: tier.popular ? `0 4px 12px ${theme.accentPrimary}40` : 'none'
                                    }}
                                >
                                    {isLoading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : isCurrentTier ? (
                                        'Current Plan'
                                    ) : (
                                        <>
                                            <CreditCard className="w-4 h-4" />
                                            Subscribe Now
                                        </>
                                    )}
                                </button>

                                <div className="space-y-2">
                                    {tier.features.slice(0, 8).map((f, i) => (
                                        <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg transition-all duration-200 hover:scale-[1.02]" style={{ backgroundColor: `${theme.textPrimary}02` }}>
                                            <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: theme.success }} />
                                            <span className="text-xs" style={{ color: theme.textSecondary }}>{f}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Enterprise Only Features */}
                <div
                    className="rounded-2xl border p-6 mb-10 animate-slide-up"
                    style={{ backgroundColor: theme.bgCard, borderColor: theme.border, animationDelay: '0.3s' }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                            <Crown className="w-5 h-5" style={{ color: theme.accentPrimary }} />
                        </div>
                        <h3 className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
                            Enterprise Exclusive Features
                        </h3>
                    </div>
                    <p className="text-sm mb-6" style={{ color: theme.textSecondary }}>
                        Get features no competitor offers — designed for DSOs and large practice groups.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {ENTERPRISE_EXCLUSIVE.map((feature, i) => {
                            const FeatureIcon = feature.icon;
                            return (
                                <div
                                    key={i}
                                    className="flex items-start gap-3 p-4 rounded-xl transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5"
                                    style={{ backgroundColor: `${theme.textPrimary}03` }}
                                >
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 hover:scale-110"
                                        style={{ backgroundColor: `${theme.accentPrimary}15` }}
                                    >
                                        <FeatureIcon className="w-5 h-5" style={{ color: theme.accentPrimary }} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>{feature.title}</p>
                                        <p className="text-xs mt-0.5" style={{ color: theme.textMuted }}>{feature.description}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Competitor Comparison Toggle */}
                <div className="text-center mb-6">
                    <button
                        onClick={() => setShowComparison(!showComparison)}
                        className="text-sm font-medium px-4 py-2 rounded-lg transition-all duration-300 hover:scale-105 active:scale-95"
                        style={{ color: theme.accentPrimary, backgroundColor: `${theme.accentPrimary}10` }}
                    >
                        {showComparison ? 'Hide' : 'Show'} Competitor Comparison
                    </button>
                </div>

                {/* Competitor Comparison Table */}
                <div
                    className={`overflow-hidden transition-all duration-500 ${showComparison ? 'max-h-[1000px] opacity-100 mb-10' : 'max-h-0 opacity-0'}`}
                >
                    <div
                        className="rounded-2xl border p-5 overflow-x-auto animate-fade-in-scale"
                        style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
                    >
                        <h3 className="text-sm font-semibold mb-4" style={{ color: theme.textPrimary }}>
                            How Maya Compares to Other Solutions
                        </h3>
                        <table className="w-full text-sm">
                            <thead>
                                <tr>
                                    <th className="text-left py-2 pr-4" style={{ color: theme.textMuted }}>Feature</th>
                                    <th className="text-center py-2 px-2 font-semibold" style={{ color: theme.accentPrimary }}>Maya AI</th>
                                    <th className="text-center py-2 px-2" style={{ color: theme.textMuted }}>Legacy Providers</th>
                                    <th className="text-center py-2 px-2" style={{ color: theme.textMuted }}>Basic Solutions</th>
                                    <th className="text-center py-2 px-2" style={{ color: theme.textMuted }}>Enterprise Tools</th>
                                </tr>
                            </thead>
                            <tbody>
                                {COMPETITOR_COMPARISON.map((row, i) => (
                                    <tr key={i} className="border-t" style={{ borderColor: theme.border }}>
                                        <td className="py-2 pr-4" style={{ color: theme.textSecondary }}>{row.feature}</td>
                                        <td className="text-center py-2 px-2">
                                            {typeof row.maya === 'boolean' ? (
                                                row.maya ? <Check className="w-4 h-4 mx-auto" style={{ color: theme.success }} /> : <X className="w-4 h-4 mx-auto" style={{ color: theme.error }} />
                                            ) : (
                                                <span className="font-semibold" style={{ color: theme.success }}>{row.maya}</span>
                                            )}
                                        </td>
                                        <td className="text-center py-2 px-2">
                                            {typeof row.legacy === 'boolean' ? (
                                                row.legacy ? <Check className="w-4 h-4 mx-auto" style={{ color: theme.textMuted }} /> : <X className="w-4 h-4 mx-auto" style={{ color: theme.error }} />
                                            ) : (
                                                <span style={{ color: theme.textMuted }}>{row.legacy}</span>
                                            )}
                                        </td>
                                        <td className="text-center py-2 px-2">
                                            {typeof row.basic === 'boolean' ? (
                                                row.basic ? <Check className="w-4 h-4 mx-auto" style={{ color: theme.textMuted }} /> : <X className="w-4 h-4 mx-auto" style={{ color: theme.error }} />
                                            ) : (
                                                <span style={{ color: theme.textMuted }}>{row.basic}</span>
                                            )}
                                        </td>
                                        <td className="text-center py-2 px-2">
                                            {typeof row.enterprise === 'boolean' ? (
                                                row.enterprise ? <Check className="w-4 h-4 mx-auto" style={{ color: theme.textMuted }} /> : <X className="w-4 h-4 mx-auto" style={{ color: theme.error }} />
                                            ) : (
                                                <span style={{ color: theme.textMuted }}>{row.enterprise}</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="text-xs mt-4" style={{ color: theme.textMuted }}>
                            * Based on typical market pricing and feature availability. Competitors include Viva AI, Dentina AI, and similar solutions.
                        </p>
                    </div>
                </div>

                {/* Add-on Credit Packs */}
                <div className="mb-10 animate-slide-up" style={{ animationDelay: '0.4s' }}>
                    <h3 className="text-lg font-semibold mb-4 text-center" style={{ color: theme.textPrimary }}>
                        Need More Credits?
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto">
                        {CREDIT_PACKS.map((pack) => (
                            <div
                                key={pack.id}
                                className="rounded-xl border p-5 text-center transition-all duration-300 hover:scale-105 hover:-translate-y-1"
                                style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
                            >
                                <p className="text-3xl font-bold" style={{ color: theme.textPrimary }}>{pack.credits}</p>
                                <p className="text-xs mb-2" style={{ color: theme.textMuted }}>credits</p>
                                <p className="text-xl font-semibold" style={{ color: theme.accentPrimary }}>${pack.price}</p>
                                <p className="text-xs mb-4" style={{ color: theme.textMuted }}>${pack.perCredit.toFixed(2)}/credit</p>
                                <button
                                    onClick={() => handlePurchaseClick('credits', pack.id)}
                                    disabled={isLoading}
                                    className="w-full py-2 rounded-lg text-sm font-medium transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    style={{
                                        backgroundColor: `${theme.accentPrimary}15`,
                                        color: theme.accentPrimary
                                    }}
                                >
                                    {isLoading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <>
                                            <CreditCard className="w-4 h-4" />
                                            Buy Now
                                        </>
                                    )}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom CTA */}
                <div className="text-center animate-fade-in" style={{ animationDelay: '0.5s' }}>
                    <p className="text-sm mb-4" style={{ color: theme.textSecondary }}>
                        All plans include 14-day free trial with 100 credits. No credit card required to start.
                    </p>
                    <div className="flex flex-wrap justify-center gap-4 text-xs" style={{ color: theme.textMuted }}>
                        <span className="px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>HIPAA Compliant</span>
                        <span className="px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>99.9% Uptime SLA</span>
                        <span className="px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>Cancel Anytime</span>
                        <span className="px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>Credits Never Expire</span>
                    </div>
                </div>
            </div>

            {/* Email Modal */}
            {showEmailModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}>
                    <div
                        className="w-full max-w-md rounded-2xl p-6 animate-fade-in-scale"
                        style={{ backgroundColor: theme.bgCard }}
                    >
                        <div className="flex items-center gap-3 mb-4">
                            <div
                                className="w-12 h-12 rounded-xl flex items-center justify-center"
                                style={{ backgroundColor: `${theme.accentPrimary}15` }}
                            >
                                <Mail className="w-6 h-6" style={{ color: theme.accentPrimary }} />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
                                    Enter Your Email
                                </h3>
                                <p className="text-xs" style={{ color: theme.textMuted }}>
                                    Required for checkout and account management
                                </p>
                            </div>
                        </div>

                        <input
                            type="email"
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full px-4 py-3 rounded-xl mb-4 outline-none transition-all duration-300 focus:ring-2"
                            style={{
                                backgroundColor: theme.bgPrimary,
                                color: theme.textPrimary,
                                border: `1px solid ${theme.border}`,
                                '--tw-ring-color': theme.accentPrimary
                            }}
                            onKeyDown={(e) => e.key === 'Enter' && handleEmailSubmit()}
                        />

                        {error && (
                            <p className="text-xs mb-4" style={{ color: theme.error }}>
                                {error}
                            </p>
                        )}

                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowEmailModal(false);
                                    setPendingPurchase(null);
                                    setError('');
                                }}
                                className="flex-1 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 hover:scale-105"
                                style={{
                                    backgroundColor: 'transparent',
                                    color: theme.textSecondary,
                                    border: `1px solid ${theme.border}`
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleEmailSubmit}
                                className="flex-1 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 hover:scale-105"
                                style={{
                                    backgroundColor: theme.accentPrimary,
                                    color: theme.textInverse
                                }}
                            >
                                Continue
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
