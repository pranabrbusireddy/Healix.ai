import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import NavBar from './NavBar';
import PatientInquiryTable from './PatientInquiryTable';
import ClinicAnalytics from './ClinicAnalytics';
import VoiceAgentLite from './VoiceAgentLite';
import ChatBot from './ChatBot';
import {
    LayoutDashboard,
    Users,
    BarChart3,
    TestTube,
    FileText,
    LogOut
} from 'lucide-react';

/**
 * Clinic Admin Dashboard
 * Full-featured portal for clinic administrators
 */
export default function ClinicAdminDashboard() {
    const { user, logout, getActiveLocationId, locations, selectedLocationId } = useAuth();
    const { theme } = useTheme();
    const locationId = getActiveLocationId();

    const [activeTab, setActiveTab] = useState('overview');

    // Get location name from locations array
    const getLocationName = () => {
        if (!locationId || !locations.length) return user?.orgName || 'Your Clinic';
        const loc = locations.find(l => l.id === locationId);
        return loc ? loc.name : user?.orgName || 'Your Clinic';
    };

    // Get org name
    const getOrgName = () => {
        return user?.orgName || 'Your Clinic';
    };

    const tabs = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'patients', label: 'Patient Inquiries', icon: Users },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'testing', label: 'Testing', icon: TestTube },
        { id: 'script', label: 'Voice Script', icon: FileText }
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
        <div className="min-h-screen" style={{ background: theme.bgPrimary }}>
            <NavBar currentView="CLINIC_ADMIN" onNavigate={() => {}} />

            <div className="max-w-7xl mx-auto p-4 md:p-8">
                {/* Header */}
                <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                            {getOrgName()}
                        </h1>
                        <p style={{ color: theme.textPrimaryMuted }}>
                            Welcome, {user?.username} — {getLocationName()}
                        </p>
                    </div>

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

                {/* Pending Setup Banner */}
                {locations.length > 0 && !locations.some(l => l.agent_status === 'active' || l.twilio_number) && (
                    <div
                        className="mb-6 p-4 rounded-xl flex items-start gap-3"
                        style={{
                            background: '#fef9c3',
                            border: '1px solid #fde68a',
                        }}
                    >
                        <div className="flex-shrink-0 mt-0.5">
                            <svg width="20" height="20" viewBox="0 0 20 20" fill="#ca8a04"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 3a1 1 0 011 1v4a1 1 0 11-2 0V6a1 1 0 011-1zm0 8a1 1 0 100 2 1 1 0 000-2z"/></svg>
                        </div>
                        <div>
                            <p className="font-semibold text-sm" style={{ color: '#92400e' }}>
                                Your clinic is being set up
                            </p>
                            <p className="text-sm mt-1" style={{ color: '#92400e' }}>
                                Our team is reviewing your registration and will activate your Maya voice agent shortly.
                                You&apos;ll receive a dedicated phone number once setup is complete.
                            </p>
                        </div>
                    </div>
                )}

                {/* Active Phone Number Display */}
                {locations.some(l => l.twilio_number) && (
                    <div
                        className="mb-6 p-4 rounded-xl flex items-center gap-3"
                        style={{
                            background: '#dcfce7',
                            border: '1px solid #bbf7d0',
                        }}
                    >
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="#16a34a"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/></svg>
                        <div>
                            <p className="font-semibold text-sm" style={{ color: '#166534' }}>
                                Maya is active! Your phone number: {' '}
                                <span className="font-mono">{locations.find(l => l.twilio_number)?.twilio_number}</span>
                            </p>
                            <p className="text-sm mt-0.5" style={{ color: '#166534' }}>
                                Forward your business line to this number, or share it directly with patients.
                            </p>
                        </div>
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
                            <ClinicAnalytics clinicId={locationId} />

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
                                        onClick={() => setActiveTab('patients')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <Users size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            View Inquiries
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            Manage patient inquiries
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setActiveTab('testing')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <TestTube size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            Test Voice Agent
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            Try your voice agent
                                        </p>
                                    </button>

                                    <button
                                        onClick={() => setActiveTab('analytics')}
                                        className="p-4 rounded-xl text-left transition-all duration-300 hover:shadow-lg flex flex-col"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                        }}
                                    >
                                        <div className="mb-3">
                                            <BarChart3 size={24} style={{ color: theme.accentPrimary }} />
                                        </div>
                                        <h3 className="font-semibold mb-1" style={{ color: theme.textPrimary }}>
                                            View Analytics
                                        </h3>
                                        <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            Performance metrics
                                        </p>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'patients' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Patient Inquiries
                            </h2>
                            <PatientInquiryTable clinicId={locationId} />
                        </div>
                    )}

                    {activeTab === 'analytics' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Analytics & Performance
                            </h2>
                            <ClinicAnalytics clinicId={locationId} />
                        </div>
                    )}

                    {activeTab === 'testing' && (
                        <div>
                            <h2 className="text-xl font-bold mb-6" style={{ color: theme.textPrimary }}>
                                Test Your Voice Agent & Chat Bot
                            </h2>

                            <div
                                className="p-6 rounded-2xl mb-6"
                                style={{
                                    background: `${theme.accentPrimary}20`,
                                    border: `1px solid ${theme.accentPrimary}40`
                                }}
                            >
                                <p style={{ color: theme.textPrimary }}>
                                    <strong>Test Mode:</strong> Data collected here will be marked as test data and can be filtered out from your main patient list.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div>
                                    <h3 className="text-lg font-semibold mb-4" style={{ color: theme.textPrimary }}>
                                        Voice Agent
                                    </h3>
                                    <VoiceAgentLite
                                        locationId={locationId}
                                        clinicName={getOrgName()}
                                        locationName={getLocationName()}
                                        testMode={true}
                                    />
                                </div>

                                <div>
                                    <h3 className="text-lg font-semibold mb-4" style={{ color: theme.textPrimary }}>
                                        Chat Bot
                                    </h3>
                                    <ChatBot
                                        locationId={locationId}
                                        clinicName={getOrgName()}
                                        locationName={getLocationName()}
                                        testMode={true}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'script' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Voice Agent Script (Read-Only)
                            </h2>

                            <div
                                className="p-6 rounded-2xl"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <div className="mb-4 p-4 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                    <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                                        <strong>Note:</strong> This script controls how your voice agent interacts with patients. Only developers can edit this script. If you need changes, please contact your administrator.
                                    </p>
                                </div>

                                <pre
                                    className="p-4 rounded-lg overflow-auto"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.05)',
                                        color: theme.textPrimary,
                                        maxHeight: '500px',
                                        fontSize: '14px',
                                        fontFamily: 'monospace'
                                    }}
                                >
                                    {`Voice Agent Configuration for ${getOrgName()}
Location: ${getLocationName()}

Model: gemini-2.5-flash-native-audio-preview
Voice: Kore
Location ID: ${locationId || 'Not set'}

System Instruction:
- Greet as Maya from ${getOrgName()}
- Ask caller's preferred language (11 Indian languages supported)
- Collect patient information for callback
- DO NOT schedule appointments
- Data collection: name, phone, email, insurance, reason for visit
- Professional and empathetic tone
- Verify spelling for names and email

Supported Languages:
English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada,
Bengali, Marathi, Gujarati, Punjabi

Full script details are managed by the development team.
Contact your administrator for script modifications.`}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
