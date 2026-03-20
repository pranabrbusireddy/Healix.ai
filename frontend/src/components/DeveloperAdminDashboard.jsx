import React, { useState, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import NavBar from './NavBar';
import PatientInquiryTable from './PatientInquiryTable';
import ClinicAnalytics from './ClinicAnalytics';
const AnalyticsDashboard = React.lazy(() => import('./AnalyticsDashboard'));
import VoiceScriptEditor from './VoiceScriptEditor';
import SecurityLogs from './SecurityLogs';
import ClinicManagement from './admin/ClinicManagement';
import TwilioNumberPool from './admin/TwilioNumberPool';
import BillingOverview from './admin/BillingOverview';
import CallLogsTab from './CallLogsTab';
import {
    LayoutDashboard,
    Users,
    BarChart3,
    FileText,
    Shield,
    Activity,
    LogOut,
    Building2,
    Phone,
    CreditCard
} from 'lucide-react';

/**
 * Developer Admin Dashboard
 * Full-featured portal for system administrators
 * Can view and manage all organizations and locations
 */
export default function DeveloperAdminDashboard() {
    const { user, logout, selectedLocationId, setSelectedLocation, locations } = useAuth();
    const { theme } = useTheme();

    const [activeTab, setActiveTab] = useState('overview');

    const getLocationName = (locId) => {
        if (!locId) return 'All Locations';
        const loc = locations.find(l => l.id === locId);
        return loc ? loc.name : 'Select Location';
    };

    const tabs = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'clinic-management', label: 'Clinics', icon: Building2 },
        { id: 'twilio-numbers', label: 'Twilio Numbers', icon: Phone },
        { id: 'billing', label: 'Billing', icon: CreditCard },
        { id: 'call-logs', label: 'Call Logs', icon: Phone },
        { id: 'clinic-data', label: 'Location Data', icon: Users },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'voice-scripts', label: 'Voice Scripts', icon: FileText },
        { id: 'security', label: 'Security', icon: Shield },
        { id: 'system-health', label: 'System Health', icon: Activity }
    ];

    const TabButton = ({ tab }) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
            <button
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-200"
                style={{
                    background: isActive
                        ? theme.accentPrimary
                        : theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
                    color: isActive ? 'white' : theme.textPrimary
                }}
            >
                <Icon size={18} className="flex-shrink-0" />
                <span className="hidden md:inline">{tab.label}</span>
            </button>
        );
    };

    return (
        <div className="min-h-screen" style={{ background: 'transparent' }}>
            <NavBar currentView="DEVELOPER_ADMIN" onNavigate={() => {}} />

            <div className="max-w-7xl mx-auto p-4 md:p-8">
                {/* Header */}
                <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                            Platform Admin Portal
                        </h1>
                        <p style={{ color: theme.textMuted }}>
                            Welcome, {user?.username} — System Administrator
                        </p>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Location Switcher */}
                        {locations.length > 0 && (
                            <div className="flex items-center gap-2">
                                <Building2 size={20} style={{ color: theme.textMuted }} />
                                <select
                                    value={selectedLocationId || 'all'}
                                    onChange={(e) => setSelectedLocation(e.target.value === 'all' ? null : e.target.value)}
                                    className="px-4 py-2 rounded-lg border font-medium"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'white',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.1)'}`,
                                        color: theme.textPrimary
                                    }}
                                >
                                    <option value="all">All Locations</option>
                                    {locations.map((loc) => (
                                        <option key={loc.id} value={loc.id}>
                                            {loc.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <button
                            onClick={logout}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                                color: theme.textPrimary
                            }}
                        >
                            <LogOut size={18} className="flex-shrink-0" />
                            <span>Logout</span>
                        </button>
                    </div>
                </div>

                {/* Current Selection Display */}
                {selectedLocationId && (
                    <div
                        className="mb-4 p-3 rounded-lg"
                        style={{
                            background: `${theme.accentPrimary}20`,
                            border: `1px solid ${theme.accentPrimary}40`
                        }}
                    >
                        <p style={{ color: theme.textPrimary }}>
                            <strong>Viewing:</strong> {getLocationName(selectedLocationId)}
                        </p>
                    </div>
                )}

                {/* Tab Navigation */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {tabs.map(tab => (
                        <TabButton key={tab.id} tab={tab} />
                    ))}
                </div>

                {/* Tab Content */}
                <div>
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            <div
                                className="p-6 rounded-2xl"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                    System Overview
                                </h2>

                                {locations.length === 0 ? (
                                    <div className="text-center py-8">
                                        <Building2 size={48} style={{ color: theme.textMuted }} className="mx-auto mb-4" />
                                        <p style={{ color: theme.textMuted }}>
                                            No locations found. Organizations will appear here as clinics register.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {locations.map((loc) => (
                                            <div key={loc.id}>
                                                <h3 className="text-lg font-semibold mb-3" style={{ color: theme.textPrimary }}>
                                                    {loc.name}
                                                </h3>
                                                <ClinicAnalytics clinicId={loc.id} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Quick Actions */}
                            <div
                                className="p-6 rounded-2xl"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                    Quick Actions
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <button
                                        onClick={() => setActiveTab('voice-scripts')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <FileText size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            Edit Voice Scripts
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
                                            Manage AI agent prompts
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setActiveTab('security')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <Shield size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            Security Logs
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
                                            Monitor access and auth
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setActiveTab('system-health')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <Activity size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            System Health
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
                                            View uptime and metrics
                                        </p>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'clinic-management' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Clinic Management
                            </h2>
                            <ClinicManagement />
                        </div>
                    )}

                    {activeTab === 'twilio-numbers' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Twilio Number Pool
                            </h2>
                            <TwilioNumberPool />
                        </div>
                    )}

                    {activeTab === 'billing' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Billing Overview
                            </h2>
                            <BillingOverview />
                        </div>
                    )}

                    {activeTab === 'call-logs' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Call Logs — {getLocationName(selectedLocationId)}
                            </h2>
                            {!selectedLocationId ? (
                                <div
                                    className="p-8 rounded-2xl text-center"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                    }}
                                >
                                    <Building2 size={48} style={{ color: theme.textMuted }} className="mx-auto mb-4" />
                                    <p style={{ color: theme.textMuted }}>
                                        Please select a location from the dropdown above to view call logs.
                                    </p>
                                </div>
                            ) : (
                                <CallLogsTab locationId={selectedLocationId} />
                            )}
                        </div>
                    )}

                    {activeTab === 'clinic-data' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Patient Inquiries — {getLocationName(selectedLocationId)}
                            </h2>
                            {!selectedLocationId ? (
                                <div
                                    className="p-8 rounded-2xl text-center"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                    }}
                                >
                                    <Building2 size={48} style={{ color: theme.textMuted }} className="mx-auto mb-4" />
                                    <p style={{ color: theme.textMuted }}>
                                        Please select a location from the dropdown above to view patient inquiries.
                                    </p>
                                </div>
                            ) : (
                                <PatientInquiryTable clinicId={selectedLocationId} />
                            )}
                        </div>
                    )}

                    {activeTab === 'analytics' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Analytics — {getLocationName(selectedLocationId)}
                            </h2>
                            <Suspense fallback={<div style={{ padding: '40px', textAlign: 'center', color: theme.textMuted }}>Loading analytics...</div>}>
                                {!selectedLocationId ? (
                                    <div className="space-y-6">
                                        {locations.map((loc) => (
                                            <div key={loc.id}>
                                                <h3 className="text-lg font-semibold mb-3" style={{ color: theme.textPrimary }}>
                                                    {loc.name}
                                                </h3>
                                                <AnalyticsDashboard clinicId={loc.id} />
                                            </div>
                                        ))}
                                        {locations.length === 0 && (
                                            <p style={{ color: theme.textMuted }}>No locations available.</p>
                                        )}
                                    </div>
                                ) : (
                                    <AnalyticsDashboard clinicId={selectedLocationId} />
                                )}
                            </Suspense>
                        </div>
                    )}

                    {activeTab === 'voice-scripts' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Voice Agent Script Editor
                            </h2>
                            <VoiceScriptEditor />
                        </div>
                    )}

                    {activeTab === 'security' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Security & Access Logs
                            </h2>
                            <SecurityLogs />
                        </div>
                    )}

                    {activeTab === 'system-health' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                System Health Monitoring
                            </h2>
                            <div
                                className="p-6 rounded-2xl"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                    <div className="p-4 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                        <p className="text-sm font-medium mb-2" style={{ color: theme.textMuted }}>
                                            API Uptime
                                        </p>
                                        <p className="text-2xl font-bold" style={{ color: '#16a34a' }}>
                                            99.9%
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                        <p className="text-sm font-medium mb-2" style={{ color: theme.textMuted }}>
                                            Avg Response Time
                                        </p>
                                        <p className="text-2xl font-bold" style={{ color: theme.textPrimary }}>
                                            245ms
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                        <p className="text-sm font-medium mb-2" style={{ color: theme.textMuted }}>
                                            Error Rate
                                        </p>
                                        <p className="text-2xl font-bold" style={{ color: '#16a34a' }}>
                                            0.1%
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <h3 className="font-semibold mb-2" style={{ color: theme.textPrimary }}>
                                            Service Status
                                        </h3>
                                        <div className="space-y-2">
                                            <ServiceStatus name="Supabase Database" status="operational" theme={theme} />
                                            <ServiceStatus name="Gemini API" status="operational" theme={theme} />
                                            <ServiceStatus name="SendGrid Email" status="operational" theme={theme} />
                                            <ServiceStatus name="Twilio Voice" status="operational" theme={theme} />
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 p-4 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                    <p className="text-sm" style={{ color: theme.textMuted }}>
                                        <strong>Note:</strong> System health monitoring is a placeholder. Full implementation would include real-time metrics from backend monitoring service.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ServiceStatus({ name, status, theme }) {
    const isOperational = status === 'operational';
    return (
        <div
            className="flex items-center justify-between p-3 rounded-lg"
            style={{
                background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)'
            }}
        >
            <span style={{ color: theme.textPrimary }}>{name}</span>
            <span
                className="px-3 py-1 rounded-full text-xs font-medium"
                style={{
                    background: isOperational ? '#dcfce7' : '#fef2f2',
                    color: isOperational ? '#16a34a' : '#dc2626'
                }}
            >
                {isOperational ? 'Operational' : 'Degraded'}
            </span>
        </div>
    );
}
