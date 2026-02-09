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
    const { user, logout, getActiveClinicId } = useAuth();
    const { theme } = useTheme();
    const clinicId = getActiveClinicId();

    const [activeTab, setActiveTab] = useState('overview');

    const getClinicName = (id) => {
        const names = {
            'reddington': 'Reddington Dental',
            'belle_mead': 'Belle Mead Dental'
        };
        return names[id] || 'Clinic';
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
                            {getClinicName(clinicId)}
                        </h1>
                        <p style={{ color: theme.textPrimaryMuted }}>
                            Welcome, {user.username}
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
                            <ClinicAnalytics clinicId={clinicId} />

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
                            <PatientInquiryTable clinicId={clinicId} />
                        </div>
                    )}

                    {activeTab === 'analytics' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Analytics & Performance
                            </h2>
                            <ClinicAnalytics clinicId={clinicId} />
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
                                    <VoiceAgentLite clinicId={clinicId} testMode={true} />
                                </div>

                                <div>
                                    <h3 className="text-lg font-semibold mb-4" style={{ color: theme.textPrimary }}>
                                        Chat Bot
                                    </h3>
                                    <ChatBot clinicId={clinicId} testMode={true} />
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
                                    {/* Script will be loaded from voiceScripts.js */}
                                    {`Voice Agent Configuration for ${getClinicName(clinicId)}

Model: gemini-2.5-flash-native-audio-preview
Voice: Kore
Clinic ID: ${clinicId}

System Instruction:
- Greet as Maya from ${getClinicName(clinicId)}
- Collect patient information for callback
- DO NOT schedule appointments
- Data collection: name, phone, email, insurance, reason for visit
- Professional and empathetic tone
- Verify spelling for names and email

Tools Available:
- savePatientInquiry: Saves collected patient data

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
