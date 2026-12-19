import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabaseClient';
import { createSubscriptionCheckout, createCustomerPortalSession } from '../services/stripeService';
import { CreditCard, Check, ArrowUpRight, Loader2, ExternalLink } from 'lucide-react';

/**
 * Plan pricing in INR —  keep in step with PLAN_PRICES_INR in backend/services/stripe_service.py.
 */
const PLAN_PRICING = [
    {
        id: 'free',
        name: 'Free',
        price: 0,
        interval: null,
        description: 'Get started with basic features',
        features: ['1 location', '50 calls/month', 'Email notifications', 'Basic analytics'],
        cta: 'Current Plan',
    },
    {
        id: 'starter',
        name: 'Starter',
        price: 999,
        interval: 'mo',
        description: 'For growing clinics',
        features: ['Up to 3 locations', '500 calls/month', 'Priority email support', 'CSV export', 'Call quality scoring'],
        cta: 'Upgrade',
        highlight: true,
    },
    {
        id: 'professional',
        name: 'Pro',
        price: 2999,
        interval: 'mo',
        description: 'For multi-location practices',
        features: ['Up to 10 locations', '2,000 calls/month', 'Dedicated support', 'Custom voice prompts', 'Advanced analytics'],
        cta: 'Upgrade',
    },
    {
        id: 'enterprise',
        name: 'Enterprise',
        price: 8999,
        interval: 'mo',
        description: 'Unlimited scale',
        features: ['Unlimited locations', '10,000 calls/month', '24/7 phone support', 'Custom integrations', 'SLA guarantee', 'HIPAA BAA'],
        cta: 'Upgrade',
    },
];

function formatINR(amount) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

const STATUS_COLORS = {
    active: { bg: '#dcfce7', text: '#166534', label: 'Active' },
    past_due: { bg: '#fef9c3', text: '#92400e', label: 'Past Due' },
    cancelled: { bg: '#fee2e2', text: '#991b1b', label: 'Cancelled' },
    trialing: { bg: '#e0e7ff', text: '#3730a3', label: 'Trial' },
    none: { bg: '#e0e7ff', text: '#3730a3', label: 'No subscription' },
};

export default function ClinicBilling() {
    const { user } = useAuth();
    const { theme } = useTheme();

    const [orgBilling, setOrgBilling] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null); // tier id or 'portal'

    const [notice, setNotice] = useState(() => {
        const result = new URLSearchParams(window.location.search).get('billing');
        if (result === 'success') return 'Payment received. Your new plan will show here within a minute or so.';
        if (result === 'cancelled') return 'Checkout was cancelled. You have not been charged.';
        return '';
    });

    useEffect(() => {
        fetchBillingInfo();
    }, [user?.orgId]);

    const fetchBillingInfo = async () => {
        if (!user?.orgId) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('organizations')
                .select('id, name, billing_plan, billing_status, stripe_customer_id, stripe_subscription_id')
                .eq('id', user.orgId)
                .single();

            if (error) throw error;
            setOrgBilling(data);
        } catch (err) {
            console.error('Error fetching billing info:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpgrade = async (tierId) => {
        if (!user) return;
        setActionLoading(tierId);
        try {
            const url = await createSubscriptionCheckout(user.userId, tierId, user.email);
            if (url) window.location.href = url;
        } catch (err) {
            console.error('Checkout error:', err);
            setNotice(err.message);
        } finally {
            setActionLoading(null);
        }
    };

    const handleManageSubscription = async () => {
        if (!user) return;
        setActionLoading('portal');
        try {
            const url = await createCustomerPortalSession(user.userId);
            if (url) window.location.href = url;
        } catch (err) {
            console.error('Portal error:', err);
            setNotice(err.message);
        } finally {
            setActionLoading(null);
        }
    };

    if (loading) {
        return (
            <div className="text-center py-12" style={{ color: theme.textMuted }}>
                Loading billing information...
            </div>
        );
    }

    const currentPlan = orgBilling?.billing_plan || 'free';
    const billingStatus = orgBilling?.billing_status || 'none';
    const statusInfo = STATUS_COLORS[billingStatus] || STATUS_COLORS.none;
    const hasSubscription = !!orgBilling?.stripe_subscription_id && ['active', 'past_due', 'trialing'].includes(billingStatus);

    const cardStyle = {
        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
    };

    return (
        <div className="space-y-6">
            {notice && (
                <p role="status" className="p-4 rounded-xl text-sm" style={{ ...cardStyle, color: theme.textPrimary }}>
                    {notice}
                </p>
            )}

            {/* Current Plan Card */}
            <div className="p-6 rounded-2xl" style={cardStyle}>
                <div className="flex items-center gap-2 mb-4">
                    <CreditCard size={20} style={{ color: theme.accentPrimary }} />
                    <h3 className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
                        Current Plan
                    </h3>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <p className="text-2xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                            {PLAN_PRICING.find(p => p.id === currentPlan)?.name || 'Free'}
                        </p>
                        <div className="flex items-center gap-3">
                            <span
                                className="text-xs font-medium px-2.5 py-1 rounded-full"
                                style={{ background: statusInfo.bg, color: statusInfo.text }}
                            >
                                {statusInfo.label}
                            </span>
                            {currentPlan !== 'free' && (
                                <span className="text-sm" style={{ color: theme.textMuted }}>
                                    {formatINR(PLAN_PRICING.find(p => p.id === currentPlan)?.price || 0)}/mo
                                </span>
                            )}
                        </div>
                    </div>

                    {hasSubscription && (
                        <button
                            onClick={handleManageSubscription}
                            disabled={actionLoading === 'portal'}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-200 hover:opacity-80"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                                color: theme.textPrimary,
                                opacity: actionLoading === 'portal' ? 0.6 : 1,
                            }}
                        >
                            {actionLoading === 'portal' ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <ExternalLink size={16} />
                            )}
                            Manage Subscription
                        </button>
                    )}
                </div>
            </div>

            {/* Plan Comparison Grid */}
            <div>
                <h3 className="text-lg font-semibold mb-4" style={{ color: theme.textPrimary }}>
                    {currentPlan === 'free' ? 'Choose a Plan' : 'Compare Plans'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {PLAN_PRICING.map(plan => {
                        const isCurrent = plan.id === currentPlan;
                        const isUpgrade = PLAN_PRICING.findIndex(p => p.id === plan.id) > PLAN_PRICING.findIndex(p => p.id === currentPlan);

                        return (
                            <div
                                key={plan.id}
                                className="p-5 rounded-2xl flex flex-col relative"
                                style={{
                                    ...cardStyle,
                                    border: plan.highlight && !isCurrent
                                        ? `2px solid ${theme.accentPrimary}`
                                        : isCurrent
                                            ? `2px solid #16a34a`
                                            : cardStyle.border,
                                }}
                            >
                                {plan.highlight && !isCurrent && (
                                    <span
                                        className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-semibold px-3 py-0.5 rounded-full"
                                        style={{ background: theme.accentPrimary, color: 'white' }}
                                    >
                                        Popular
                                    </span>
                                )}

                                <h4 className="font-semibold text-lg mb-1" style={{ color: theme.textPrimary }}>
                                    {plan.name}
                                </h4>
                                <p className="text-sm mb-4" style={{ color: theme.textMuted }}>
                                    {plan.description}
                                </p>

                                <div className="mb-4">
                                    <span className="text-3xl font-bold" style={{ color: theme.textPrimary }}>
                                        {plan.price === 0 ? '₹0' : formatINR(plan.price)}
                                    </span>
                                    {plan.interval && (
                                        <span className="text-sm" style={{ color: theme.textMuted }}>
                                            /{plan.interval}
                                        </span>
                                    )}
                                </div>

                                <ul className="space-y-2 mb-6 flex-1">
                                    {plan.features.map(feature => (
                                        <li key={feature} className="flex items-start gap-2 text-sm">
                                            <Check size={14} className="flex-shrink-0 mt-0.5" style={{ color: '#16a34a' }} />
                                            <span style={{ color: theme.textPrimary }}>{feature}</span>
                                        </li>
                                    ))}
                                </ul>

                                {isCurrent ? (
                                    <button
                                        disabled
                                        className="w-full py-2.5 rounded-lg font-medium text-sm"
                                        style={{ background: '#dcfce7', color: '#166534' }}
                                    >
                                        Current Plan
                                    </button>
                                ) : isUpgrade && !hasSubscription ? (
                                    <button
                                        onClick={() => handleUpgrade(plan.id)}
                                        disabled={!!actionLoading}
                                        className="w-full py-2.5 rounded-lg font-medium text-sm flex items-center justify-center gap-1.5 transition-all duration-200 hover:opacity-90"
                                        style={{
                                            background: theme.accentPrimary,
                                            color: 'white',
                                            opacity: actionLoading ? 0.6 : 1,
                                        }}
                                    >
                                        {actionLoading === plan.id ? (
                                            <Loader2 size={14} className="animate-spin" />
                                        ) : (
                                            <ArrowUpRight size={14} />
                                        )}
                                        Upgrade
                                    </button>
                                ) : (
                                    <button
                                        disabled
                                        className="w-full py-2.5 rounded-lg font-medium text-sm"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
                                            color: theme.textMuted,
                                        }}
                                    >
                                        {hasSubscription ? 'Contact us to change' : 'Included'}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
