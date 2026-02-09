import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabaseClient';
import { Shield, AlertTriangle, CheckCircle, XCircle, Filter, Calendar } from 'lucide-react';

/**
 * Security Logs Component
 * Displays authentication attempts and security events
 */
export default function SecurityLogs() {
    const { theme } = useTheme();

    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterType, setFilterType] = useState('all'); // 'all', 'success', 'failed'
    const [dateRange, setDateRange] = useState('7'); // days

    useEffect(() => {
        loadSecurityLogs();
    }, [filterType, dateRange]);

    const loadSecurityLogs = async () => {
        setLoading(true);
        try {
            // Calculate date threshold
            const daysAgo = new Date();
            daysAgo.setDate(daysAgo.getDate() - parseInt(dateRange));

            let query = supabase
                .from('security_logs')
                .select('*')
                .gte('timestamp', daysAgo.toISOString())
                .order('timestamp', { ascending: false })
                .limit(100);

            // Apply filters
            if (filterType !== 'all') {
                query = query.eq('event_type', filterType);
            }

            const { data, error } = await query;

            if (error) throw error;

            // Map to frontend format
            const logData = data.map(log => ({
                id: log.id,
                timestamp: log.timestamp,
                eventType: log.event_type,
                username: log.username,
                ipAddress: log.ip_address,
                userAgent: log.user_agent,
                clinicId: log.clinic_id,
                failureReason: log.failure_reason,
                success: log.success
            }));

            setLogs(logData);
        } catch (error) {
            console.error('Error loading security logs:', error);
            // Use mock data for demonstration
            setLogs(generateMockLogs());
        } finally {
            setLoading(false);
        }
    };

    const generateMockLogs = () => {
        return [
            {
                id: '1',
                timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
                eventType: 'login_success',
                username: 'reddington_admin',
                ipAddress: '192.168.1.100',
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
                clinicId: 'reddington'
            },
            {
                id: '2',
                timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
                eventType: 'login_failed',
                username: 'bellemead_admin',
                ipAddress: '192.168.1.105',
                userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
                failureReason: 'Invalid password'
            },
            {
                id: '3',
                timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
                eventType: 'login_success',
                username: 'developer',
                ipAddress: '192.168.1.120',
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
                clinicId: null
            },
            {
                id: '4',
                timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
                eventType: 'logout',
                username: 'reddington_admin',
                ipAddress: '192.168.1.100',
                userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
                clinicId: 'reddington'
            },
            {
                id: '5',
                timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
                eventType: 'login_failed',
                username: 'unknown_user',
                ipAddress: '203.0.113.42',
                userAgent: 'curl/7.68.0',
                failureReason: 'User not found'
            }
        ];
    };

    const getEventIcon = (eventType) => {
        switch (eventType) {
            case 'login_success':
                return <CheckCircle size={20} style={{ color: '#16a34a' }} />;
            case 'login_failed':
                return <XCircle size={20} style={{ color: '#dc2626' }} />;
            case 'logout':
                return <Shield size={20} style={{ color: theme.textPrimaryMuted }} />;
            default:
                return <AlertTriangle size={20} style={{ color: '#ca8a04' }} />;
        }
    };

    const getEventLabel = (eventType) => {
        const labels = {
            'login_success': 'Login Success',
            'login_failed': 'Login Failed',
            'logout': 'Logout',
            'password_reset': 'Password Reset',
            'account_locked': 'Account Locked'
        };
        return labels[eventType] || eventType;
    };

    const getEventColor = (eventType) => {
        switch (eventType) {
            case 'login_success':
                return { bg: '#dcfce7', color: '#16a34a' };
            case 'login_failed':
                return { bg: '#fef2f2', color: '#dc2626' };
            case 'logout':
                return { bg: '#f3f4f6', color: '#6b7280' };
            default:
                return { bg: '#fef9c3', color: '#ca8a04' };
        }
    };

    const formatTimestamp = (timestamp) => {
        if (!timestamp) return 'N/A';
        const date = new Date(timestamp);
        return date.toLocaleString();
    };

    return (
        <div className="space-y-4">
            {/* Controls */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                {/* Event Type Filter */}
                <div className="flex items-center gap-2">
                    <Filter size={20} style={{ color: theme.textPrimaryMuted }} />
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="px-4 py-2 rounded-lg border font-medium"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.text
                        }}
                    >
                        <option value="all">All Events</option>
                        <option value="login_success">Successful Logins</option>
                        <option value="login_failed">Failed Logins</option>
                        <option value="logout">Logouts</option>
                    </select>
                </div>

                {/* Date Range Filter */}
                <div className="flex items-center gap-2">
                    <Calendar size={20} style={{ color: theme.textPrimaryMuted }} />
                    <select
                        value={dateRange}
                        onChange={(e) => setDateRange(e.target.value)}
                        className="px-4 py-2 rounded-lg border font-medium"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.text
                        }}
                    >
                        <option value="1">Last 24 Hours</option>
                        <option value="7">Last 7 Days</option>
                        <option value="30">Last 30 Days</option>
                        <option value="90">Last 90 Days</option>
                    </select>
                </div>

                <button
                    onClick={loadSecurityLogs}
                    className="px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                    style={{
                        background: theme.accentPrimary,
                        color: 'white'
                    }}
                >
                    Refresh
                </button>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div
                    className="p-4 rounded-lg"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <p className="text-sm font-medium mb-2" style={{ color: theme.textPrimaryMuted }}>
                        Total Events
                    </p>
                    <p className="text-2xl font-bold" style={{ color: theme.textPrimary }}>
                        {logs.length}
                    </p>
                </div>

                <div
                    className="p-4 rounded-lg"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <p className="text-sm font-medium mb-2" style={{ color: theme.textPrimaryMuted }}>
                        Successful Logins
                    </p>
                    <p className="text-2xl font-bold" style={{ color: '#16a34a' }}>
                        {logs.filter(log => log.eventType === 'login_success').length}
                    </p>
                </div>

                <div
                    className="p-4 rounded-lg"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <p className="text-sm font-medium mb-2" style={{ color: theme.textPrimaryMuted }}>
                        Failed Logins
                    </p>
                    <p className="text-2xl font-bold" style={{ color: '#dc2626' }}>
                        {logs.filter(log => log.eventType === 'login_failed').length}
                    </p>
                </div>
            </div>

            {/* Logs Table */}
            <div
                className="rounded-2xl overflow-hidden"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                {loading ? (
                    <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                        Loading security logs...
                    </div>
                ) : logs.length === 0 ? (
                    <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                        No security logs found for the selected filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        TIMESTAMP
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        EVENT
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        USERNAME
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        IP ADDRESS
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        DETAILS
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log, index) => {
                                    const eventColor = getEventColor(log.eventType);
                                    return (
                                        <tr
                                            key={log.id}
                                            style={{
                                                borderBottom: index < logs.length - 1
                                                    ? `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'}`
                                                    : 'none'
                                            }}
                                        >
                                            <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                                {formatTimestamp(log.timestamp)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    {getEventIcon(log.eventType)}
                                                    <span
                                                        className="px-2 py-1 rounded-full text-xs font-medium"
                                                        style={{
                                                            background: eventColor.bg,
                                                            color: eventColor.color
                                                        }}
                                                    >
                                                        {getEventLabel(log.eventType)}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-medium" style={{ color: theme.textPrimary }}>
                                                {log.username}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-sm" style={{ color: theme.textPrimary }}>
                                                {log.ipAddress}
                                            </td>
                                            <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                                {log.failureReason && (
                                                    <span className="text-xs" style={{ color: '#dc2626' }}>
                                                        {log.failureReason}
                                                    </span>
                                                )}
                                                {log.clinicId && (
                                                    <span className="text-xs">
                                                        Clinic: {log.clinicId}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Note */}
            <div
                className="p-4 rounded-lg"
                style={{
                    background: `${theme.accentPrimary}10`,
                    border: `1px solid ${theme.accentPrimary}40`
                }}
            >
                <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                    <strong>Note:</strong> Security logging is connected to Supabase. Make sure the security_logs table exists and RLS policies are configured properly.
                </p>
            </div>
        </div>
    );
}
