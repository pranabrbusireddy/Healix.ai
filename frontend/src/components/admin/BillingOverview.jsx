import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { getBillingOverview, updateClinicPlan } from '../../services/adminService';
import {
    CreditCard, DollarSign, Building2, Loader, CheckCircle, AlertCircle, XCircle
} from 'lucide-react';

const PLAN_COLORS = {
    free: { bg: '#f3f4f6', color: '#6b7280' },
    starter: { bg: '#dbeafe', color: '#2563eb' },
    professional: { bg: '#e0e7ff', color: '#4f46e5' },
    enterprise: { bg: '#fae8ff', color: '#9333ea' },
};

const BILLING_STATUS_CONFIG = {
    none: { label: 'No Billing', color: '#6b7280', icon: CreditCard },
    active: { label: 'Active', color: '#16a34a', icon: CheckCircle },
    past_due: { label: 'Past Due', color: '#dc2626', icon: AlertCircle },
    trialing: { label: 'Trial', color: '#ca8a04', icon: CreditCard },
    cancelled: { label: 'Cancelled', color: '#6b7280', icon: XCircle },
};

export default function BillingOverview() {
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [updatingPlan, setUpdatingPlan] = useState(null);

    useEffect(() => {
        loadBilling();
    }, []);

    const loadBilling = async () => {
        setLoading(true);
        try {
            const result = await getBillingOverview();
            setData(result);
        } catch (err) {
            console.error('Failed to load billing:', err);
        } finally {
            setLoading(false);
        }
    };

    const handlePlanChange = async (orgId, newPlan) => {
        setUpdatingPlan(orgId);
        try {
            await updateClinicPlan(orgId, newPlan);
            await loadBilling();
        } catch (err) {
            alert(`Plan update failed: ${err.message}`);
        } finally {
            setUpdatingPlan(null);
        }
    };

    const card = {
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
    };

    if (loading) {
        return (
            <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                <Loader size={24} className="animate-spin mx-auto mb-2" />
                Loading billing data...
            </div>
        );
    }

    if (!data) {
        return (
            <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                Failed to load billing data.
            </div>
        );
    }

    const planDist = data.planDistribution || {};

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl" style={card}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textPrimaryMuted }}>Total Organizations</p>
                    <p className="text-2xl font-bold" style={{ color: theme.textPrimary }}>{data.totalOrgs}</p>
                </div>
                <div className="p-4 rounded-xl" style={card}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textPrimaryMuted }}>Active Subscriptions</p>
                    <p className="text-2xl font-bold" style={{ color: '#16a34a' }}>{data.activeSubscriptions}</p>
                </div>
                {['starter', 'professional', 'enterprise'].map((plan) => (
                    <div key={plan} className="p-4 rounded-xl" style={card}>
                        <p className="text-sm font-medium mb-1 capitalize" style={{ color: theme.textPrimaryMuted }}>{plan}</p>
                        <p className="text-2xl font-bold" style={{ color: PLAN_COLORS[plan]?.color || theme.textPrimary }}>
                            {planDist[plan] || 0}
                        </p>
                    </div>
                ))}
            </div>

            {/* Plan Distribution Bar */}
            {data.totalOrgs > 0 && (
                <div className="p-4 rounded-xl" style={card}>
                    <h3 className="font-semibold mb-3 text-sm" style={{ color: theme.textPrimary }}>Plan Distribution</h3>
                    <div className="flex h-6 rounded-full overflow-hidden" style={{ background: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)' }}>
                        {Object.entries(planDist).map(([plan, count]) => {
                            const pct = (count / data.totalOrgs) * 100;
                            const colors = PLAN_COLORS[plan] || PLAN_COLORS.free;
                            return pct > 0 ? (
                                <div key={plan} style={{ width: `${pct}%`, background: colors.color }} title={`${plan}: ${count}`} />
                            ) : null;
                        })}
                    </div>
                    <div className="flex gap-4 mt-2">
                        {Object.entries(planDist).map(([plan, count]) => {
                            const colors = PLAN_COLORS[plan] || PLAN_COLORS.free;
                            return (
                                <div key={plan} className="flex items-center gap-1 text-xs">
                                    <span className="w-2 h-2 rounded-full" style={{ background: colors.color }} />
                                    <span className="capitalize" style={{ color: theme.textPrimaryMuted }}>{plan}: {count}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Per-Clinic Billing Table */}
            <div className="rounded-2xl overflow-hidden" style={card}>
                <div className="p-4 border-b" style={{ borderColor: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
                    <h3 className="font-semibold" style={{ color: theme.textPrimary }}>Per-Clinic Billing</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr style={{ background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }}>
                                {['Clinic', 'Plan', 'Billing Status', 'Stripe ID', 'Actions'].map((h) => (
                                    <th key={h} className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {(data.orgs || []).map((org) => {
                                const plan = org.billing_plan || org.plan || 'free';
                                const planColors = PLAN_COLORS[plan] || PLAN_COLORS.free;
                                const billingStatus = org.billing_status || 'none';
                                const statusCfg = BILLING_STATUS_CONFIG[billingStatus] || BILLING_STATUS_CONFIG.none;

                                return (
                                    <tr key={org.id} className="border-t" style={{ borderColor: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}>
                                        <td className="px-4 py-3">
                                            <span className="font-medium text-sm" style={{ color: theme.textPrimary }}>{org.name}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold capitalize" style={{
                                                background: planColors.bg, color: planColors.color,
                                            }}>{plan}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="text-xs font-medium" style={{ color: statusCfg.color }}>
                                                {statusCfg.label}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-xs font-mono" style={{ color: theme.textPrimaryMuted }}>
                                            {org.stripe_customer_id ? org.stripe_customer_id.substring(0, 16) + '...' : '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <select
                                                value={plan}
                                                onChange={(e) => handlePlanChange(org.id, e.target.value)}
                                                disabled={updatingPlan === org.id}
                                                className="px-2 py-1 rounded text-xs border"
                                                style={{ ...card, color: theme.text }}
                                            >
                                                <option value="free">Free</option>
                                                <option value="starter">Starter</option>
                                                <option value="professional">Professional</option>
                                                <option value="enterprise">Enterprise</option>
                                            </select>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
