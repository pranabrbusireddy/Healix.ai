import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { getInquiryStats, getRecentInquiries, getCallLogsByLocation } from '../services/inquiryService';
import { TrendingUp, Users, Phone, Mail, Clock, CheckCircle, Star } from 'lucide-react';

/**
 * Clinic Analytics Component
 * Displays performance metrics and trends
 */
export default function ClinicAnalytics({ clinicId }) {
    const { theme } = useTheme();

    const [stats, setStats] = useState(null);
    const [recentInquiries, setRecentInquiries] = useState([]);
    const [qualityMetrics, setQualityMetrics] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadAnalytics();
    }, [clinicId]);

    const loadAnalytics = async () => {
        setLoading(true);
        try {
            const [statsData, recentData, callLogs] = await Promise.all([
                getInquiryStats(clinicId),
                getRecentInquiries(clinicId, 7),
                getCallLogsByLocation(clinicId).catch(() => []),
            ]);

            setStats(statsData);
            setRecentInquiries(recentData);

            // Compute quality metrics from call logs
            const scored = callLogs.filter(c => c.qualityScore);
            if (scored.length > 0) {
                const avgCompleteness = Math.round(scored.reduce((s, c) => s + c.qualityScore.data_completeness, 0) / scored.length);
                const avgProfessionalism = Math.round(scored.reduce((s, c) => s + c.qualityScore.professionalism, 0) / scored.length);
                const sentiments = { positive: 0, neutral: 0, negative: 0 };
                scored.forEach(c => { sentiments[c.qualityScore.sentiment] = (sentiments[c.qualityScore.sentiment] || 0) + 1; });
                setQualityMetrics({ avgCompleteness, avgProfessionalism, sentiments, totalScored: scored.length });
            }
        } catch (error) {
            console.error('Error loading analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="text-center py-8" style={{ color: theme.textMuted }}>
                Loading analytics...
            </div>
        );
    }

    const StatCard = ({ icon: Icon, label, value, color, sublabel }) => (
        <div
            className="p-6 rounded-2xl"
            style={{
                background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
            }}
        >
            <div className="flex items-start justify-between">
                <div className="flex-1">
                    <p className="text-sm font-medium mb-2" style={{ color: theme.textMuted }}>
                        {label}
                    </p>
                    <p className="text-3xl font-bold mb-1" style={{ color: theme.textPrimary }}>
                        {value}
                    </p>
                    {sublabel && (
                        <p className="text-xs" style={{ color: theme.textMuted }}>
                            {sublabel}
                        </p>
                    )}
                </div>
                <div
                    className="p-2.5 rounded-lg flex-shrink-0"
                    style={{ background: `${color}15` }}
                >
                    <Icon size={18} style={{ color }} />
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    icon={Users}
                    label="Total Inquiries"
                    value={stats?.total || 0}
                    color={theme.accentPrimary}
                    sublabel="All time"
                />
                <StatCard
                    icon={Clock}
                    label="New Inquiries"
                    value={stats?.new || 0}
                    color="#dc2626"
                    sublabel="Awaiting contact"
                />
                <StatCard
                    icon={Phone}
                    label="Contacted"
                    value={stats?.contacted || 0}
                    color="#ca8a04"
                    sublabel="In progress"
                />
                <StatCard
                    icon={CheckCircle}
                    label="Scheduled"
                    value={stats?.scheduled || 0}
                    color="#16a34a"
                    sublabel="Converted"
                />
            </div>

            {/* Email / Quality / Trend Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div
                    className="p-6 rounded-2xl"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <Mail size={16} style={{ color: theme.accentPrimary }} />
                        <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                            Email Notifications
                        </h3>
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>Sent:</span>
                            <span className="font-medium" style={{ color: '#16a34a' }}>
                                {stats?.emailsSent || 0}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>Failed:</span>
                            <span className="font-medium" style={{ color: '#dc2626' }}>
                                {stats?.emailsFailed || 0}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>Success Rate:</span>
                            <span className="font-medium" style={{ color: theme.textPrimary }}>
                                {stats?.emailsSent > 0
                                    ? Math.round((stats.emailsSent / (stats.emailsSent + stats.emailsFailed)) * 100)
                                    : 0}%
                            </span>
                        </div>
                    </div>
                </div>

                <div
                    className="p-6 rounded-2xl"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <TrendingUp size={16} style={{ color: theme.accentPrimary }} />
                        <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                            Last 7 Days
                        </h3>
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>New Inquiries:</span>
                            <span className="font-medium" style={{ color: theme.textPrimary }}>
                                {recentInquiries.length}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>Avg per day:</span>
                            <span className="font-medium" style={{ color: theme.textPrimary }}>
                                {(recentInquiries.length / 7).toFixed(1)}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span style={{ color: theme.textMuted }}>Conversion:</span>
                            <span className="font-medium" style={{ color: theme.textPrimary }}>
                                {recentInquiries.length > 0
                                    ? Math.round((recentInquiries.filter(i => i.status === 'scheduled').length / recentInquiries.length) * 100)
                                    : 0}%
                            </span>
                        </div>
                    </div>
                </div>

                <div
                    className="p-6 rounded-2xl"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <Star size={16} style={{ color: theme.accentPrimary }} />
                        <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                            Call Quality
                        </h3>
                    </div>
                    {qualityMetrics ? (
                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <span style={{ color: theme.textMuted }}>Data Completeness:</span>
                                <span className="font-medium" style={{ color: qualityMetrics.avgCompleteness >= 70 ? '#16a34a' : qualityMetrics.avgCompleteness >= 40 ? '#ca8a04' : '#dc2626' }}>
                                    {qualityMetrics.avgCompleteness}%
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span style={{ color: theme.textMuted }}>Professionalism:</span>
                                <span className="font-medium" style={{ color: qualityMetrics.avgProfessionalism >= 70 ? '#16a34a' : qualityMetrics.avgProfessionalism >= 40 ? '#ca8a04' : '#dc2626' }}>
                                    {qualityMetrics.avgProfessionalism}%
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span style={{ color: theme.textMuted }}>Sentiment:</span>
                                <span className="font-medium" style={{ color: theme.textPrimary }}>
                                    {qualityMetrics.sentiments.positive} pos / {qualityMetrics.sentiments.neutral} neu / {qualityMetrics.sentiments.negative} neg
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span style={{ color: theme.textMuted }}>Calls Scored:</span>
                                <span className="font-medium" style={{ color: theme.textPrimary }}>
                                    {qualityMetrics.totalScored}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm" style={{ color: theme.textMuted }}>No scored calls yet</p>
                    )}
                </div>
            </div>

            {/* Recent Activity */}
            <div
                className="p-6 rounded-2xl"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                <h3 className="font-semibold mb-4" style={{ color: theme.textPrimary }}>
                    Recent Inquiries
                </h3>
                {recentInquiries.length === 0 ? (
                    <p style={{ color: theme.textMuted }}>No recent inquiries</p>
                ) : (
                    <div className="space-y-3">
                        {recentInquiries.slice(0, 5).map(inquiry => (
                            <div
                                key={inquiry.id}
                                className="flex justify-between items-center p-3 rounded-lg"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)'
                                }}
                            >
                                <div>
                                    <p className="font-medium" style={{ color: theme.textPrimary }}>
                                        {inquiry.firstName} {inquiry.lastName}
                                    </p>
                                    <p className="text-sm" style={{ color: theme.textMuted }}>
                                        {inquiry.reasonForVisit}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm" style={{ color: theme.textMuted }}>
                                        {inquiry.createdAt?.toDate?.().toLocaleDateString()}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
