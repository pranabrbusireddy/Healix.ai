import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
    getAnalyticsOverview,
    getCallAnalytics,
    getInquiryAnalytics,
    getPrescriptionAnalytics,
    getWhatsAppAnalytics,
} from '../services/analyticsService';
import {
    LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { Phone, Users, FileText, MessageSquare, DollarSign } from 'lucide-react';

const COLORS = ['#06b6d4', '#14b8a6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#10b981', '#6366f1'];
const PIE_COLORS = { draft: '#f59e0b', finalized: '#06b6d4', sent: '#10b981', cancelled: '#ef4444' };

export default function AnalyticsDashboard({ clinicId }) {
    const { theme } = useTheme();
    const { authenticatedFetch } = useAuth();

    const [days, setDays] = useState(30);
    const [overview, setOverview] = useState(null);
    const [calls, setCalls] = useState(null);
    const [inquiries, setInquiries] = useState(null);
    const [prescriptions, setPrescriptions] = useState(null);
    const [whatsapp, setWhatsapp] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!clinicId) return;
        let cancelled = false;
        setLoading(true);

        Promise.all([
            getAnalyticsOverview(clinicId, days, authenticatedFetch),
            getCallAnalytics(clinicId, days, authenticatedFetch),
            getInquiryAnalytics(clinicId, days, authenticatedFetch),
            getPrescriptionAnalytics(clinicId, days, authenticatedFetch),
            getWhatsAppAnalytics(clinicId, days, authenticatedFetch),
        ])
            .then(([o, c, i, p, w]) => {
                if (cancelled) return;
                setOverview(o);
                setCalls(c);
                setInquiries(i);
                setPrescriptions(p);
                setWhatsapp(w);
            })
            .catch((err) => console.error('Analytics load failed:', err))
            .finally(() => { if (!cancelled) setLoading(false); });

        return () => { cancelled = true; };
    }, [clinicId, days, authenticatedFetch]);

    // ---- Shared styles ----
    const cardStyle = {
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
        borderRadius: '1rem',
        padding: '1.5rem',
    };

    const chartTextColor = theme.textMuted;

    // ---- Loading ----
    if (loading) {
        return (
            <div style={{ color: theme.textMuted, textAlign: 'center', padding: '3rem 0' }}>
                Loading analytics...
            </div>
        );
    }

    // ---- Helpers ----
    const KpiCard = ({ icon: Icon, label, value, color, sublabel }) => (
        <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <p style={{ color: theme.textMuted, fontSize: '0.875rem', marginBottom: '0.5rem' }}>{label}</p>
                    <p style={{ color: theme.textPrimary, fontSize: '1.875rem', fontWeight: 700, marginBottom: '0.25rem' }}>{value}</p>
                    {sublabel && <p style={{ color: theme.textMuted, fontSize: '0.75rem' }}>{sublabel}</p>}
                </div>
                <div style={{ background: `${color}15`, padding: '0.625rem', borderRadius: '0.5rem' }}>
                    <Icon size={18} style={{ color }} />
                </div>
            </div>
        </div>
    );

    const ChartCard = ({ title, children, half }) => (
        <div style={{ ...cardStyle, ...(half ? { flex: '1 1 48%', minWidth: 300 } : {}) }}>
            <h3 style={{ color: theme.textPrimary, fontWeight: 600, marginBottom: '1rem', fontSize: '0.95rem' }}>{title}</h3>
            {children}
        </div>
    );

    const NoData = () => (
        <div style={{ color: theme.textMuted, textAlign: 'center', padding: '2rem 0', fontSize: '0.875rem' }}>
            No data yet
        </div>
    );

    const hasCallData = calls && calls.byDay?.some(d => d.count > 0);
    const hasInquiryData = inquiries && inquiries.byDay?.some(d => d.count > 0);
    const hasRxData = prescriptions && Object.keys(prescriptions.byStatus || {}).length > 0;
    const hasWaData = whatsapp && whatsapp.byDay?.some(d => d.sent > 0 || d.delivered > 0 || d.failed > 0);

    // Merge calls + inquiries for dual-line chart
    const timeSeriesData = (calls?.byDay || []).map((c, i) => ({
        date: c.date.slice(5), // MM-DD
        Calls: c.count,
        Inquiries: inquiries?.byDay?.[i]?.count || 0,
    }));

    // Pie data for prescriptions
    const pieData = Object.entries(prescriptions?.byStatus || {}).map(([name, value]) => ({ name, value }));

    // Short date formatter for XAxis
    const shortDate = (d) => d; // already MM-DD

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Date range toggle */}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
                {[7, 30, 90].map((d) => (
                    <button
                        key={d}
                        onClick={() => setDays(d)}
                        style={{
                            padding: '0.375rem 1rem',
                            borderRadius: '0.5rem',
                            border: `1px solid ${days === d ? theme.accentPrimary : theme.name === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
                            background: days === d ? theme.accentPrimary : 'transparent',
                            color: days === d ? '#fff' : theme.textMuted,
                            cursor: 'pointer',
                            fontWeight: days === d ? 600 : 400,
                            fontSize: '0.875rem',
                        }}
                    >
                        {d}d
                    </button>
                ))}
            </div>

            {/* KPI cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                <KpiCard icon={Phone} label="Calls Today" value={overview?.callsToday ?? 0} color="#06b6d4" sublabel={`${overview?.callsThisWeek ?? 0} this week`} />
                <KpiCard icon={Users} label="Inquiries This Week" value={overview?.inquiriesThisWeek ?? 0} color="#14b8a6" sublabel={`${overview?.inquiriesThisMonth ?? 0} this month`} />
                <KpiCard icon={FileText} label="Prescriptions" value={overview?.prescriptionsThisMonth ?? 0} color="#f59e0b" sublabel="This month" />
                <KpiCard icon={MessageSquare} label="WhatsApp Delivery" value={`${Math.round((overview?.whatsappDeliveryRate ?? 0) * 100)}%`} color="#8b5cf6" sublabel="Delivery rate" />
                <KpiCard icon={DollarSign} label="WhatsApp Cost" value={`$${(overview?.whatsappCostThisMonth ?? 0).toFixed(2)}`} color="#ef4444" sublabel="This month" />
            </div>

            {/* Calls + Inquiries over time */}
            <ChartCard title={`Calls & Inquiries — Last ${days} Days`}>
                {hasCallData || hasInquiryData ? (
                    <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={timeSeriesData}>
                            <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                            <XAxis dataKey="date" tick={{ fill: chartTextColor, fontSize: 11 }} interval={Math.max(0, Math.floor(days / 8) - 1)} />
                            <YAxis allowDecimals={false} tick={{ fill: chartTextColor, fontSize: 11 }} />
                            <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                            <Legend />
                            <Line type="monotone" dataKey="Calls" stroke="#06b6d4" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="Inquiries" stroke="#14b8a6" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                ) : <NoData />}
            </ChartCard>

            {/* Row: Calls by Hour + Top Reasons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
                <ChartCard title="Calls by Hour of Day" half>
                    {hasCallData ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={calls.byHour}>
                                <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                                <XAxis dataKey="hour" tick={{ fill: chartTextColor, fontSize: 10 }} />
                                <YAxis allowDecimals={false} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                                <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>

                <ChartCard title="Top Reasons for Visit" half>
                    {inquiries?.topReasons?.length > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={inquiries.topReasons} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                                <XAxis type="number" allowDecimals={false} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <YAxis dataKey="reason" type="category" width={120} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                                <Bar dataKey="count" fill="#14b8a6" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>
            </div>

            {/* Row: Prescription Status + Insurance */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
                <ChartCard title="Prescription Status" half>
                    {hasRxData ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={85}
                                    dataKey="value"
                                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                    labelLine={false}
                                >
                                    {pieData.map((entry) => (
                                        <Cell key={entry.name} fill={PIE_COLORS[entry.name] || COLORS[0]} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>

                <ChartCard title="Insurance Providers" half>
                    {inquiries?.insuranceBreakdown?.length > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={inquiries.insuranceBreakdown} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                                <XAxis type="number" allowDecimals={false} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <YAxis dataKey="provider" type="category" width={120} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                                <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>
            </div>

            {/* Row: WhatsApp messages + cost */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
                <ChartCard title={`WhatsApp Messages — Last ${days} Days`} half>
                    {hasWaData ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={whatsapp.byDay}>
                                <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                                <XAxis dataKey="date" tick={{ fill: chartTextColor, fontSize: 10 }} tickFormatter={(v) => v.slice(5)} interval={Math.max(0, Math.floor(days / 8) - 1)} />
                                <YAxis allowDecimals={false} tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} />
                                <Legend />
                                <Bar dataKey="sent" stackId="a" fill="#f59e0b" />
                                <Bar dataKey="delivered" stackId="a" fill="#10b981" />
                                <Bar dataKey="failed" stackId="a" fill="#ef4444" />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>

                <ChartCard title={`WhatsApp Cost — Last ${days} Days`} half>
                    {whatsapp?.totalCost > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={whatsapp.costByDay}>
                                <CartesianGrid strokeDasharray="3 3" stroke={theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} />
                                <XAxis dataKey="date" tick={{ fill: chartTextColor, fontSize: 10 }} tickFormatter={(v) => v.slice(5)} interval={Math.max(0, Math.floor(days / 8) - 1)} />
                                <YAxis tick={{ fill: chartTextColor, fontSize: 11 }} />
                                <Tooltip contentStyle={{ background: theme.bgSecondary, border: 'none', borderRadius: 8, color: theme.textPrimary }} formatter={(v) => `$${v.toFixed(2)}`} />
                                <Bar dataKey="cost" fill="#ef4444" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <NoData />}
                </ChartCard>
            </div>
        </div>
    );
}
