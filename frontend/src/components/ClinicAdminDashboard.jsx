import React, { useState, useEffect, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabaseClient';
import { languageNames } from '../config/languages';
import OnboardingWizard from './OnboardingWizard';
import NavBar from './NavBar';
import PatientInquiryTable from './PatientInquiryTable';
import ClinicAnalytics from './ClinicAnalytics';
const AnalyticsDashboard = React.lazy(() => import('./AnalyticsDashboard'));
import VoiceAgentLite from './VoiceAgentLite';
import ChatBot from './ChatBot';
import CallLogsTab from './CallLogsTab';
import ClinicBilling from './ClinicBilling';
import PrescriptionList from './PrescriptionList';
import WhatsAppLogsTab from './WhatsAppLogsTab';
import {
    LayoutDashboard,
    Users,
    BarChart3,
    TestTube,
    FileText,
    LogOut,
    Phone,
    CreditCard,
    Pill,
    MessageCircle
} from 'lucide-react';

/**
 * Clinic Admin Dashboard
 * Full-featured portal for clinic administrators
 */
export default function ClinicAdminDashboard() {
    const { user, logout, getActiveLocationId, locations, selectedLocationId } = useAuth();
    const { theme } = useTheme();
    const locationId = getActiveLocationId();

    const [activeTab, setActiveTab] = useState(
        () => new URLSearchParams(window.location.search).has('billing') ? 'billing' : 'overview'
    );
    const [specialtyKey, setSpecialtyKey] = useState('general_practice');
    const [orgName, setOrgName] = useState('');

    // Fetch the clinic's name and specialty
    useEffect(() => {
        if (user?.orgId) {
            supabase
                .from('organizations')
                .select('name, specialty_key')
                .eq('id', user.orgId)
                .single()
                .then(({ data }) => {
                    if (data?.specialty_key) setSpecialtyKey(data.specialty_key);
                    if (data?.name) setOrgName(data.name);
                });
        }
    }, [user?.orgId]);

    // Get location name from locations array
    const getLocationName = () => {
        if (!locationId || !locations.length) return orgName || 'Your Clinic';
        const loc = locations.find(l => l.id === locationId);
        return loc ? loc.name : orgName || 'Your Clinic';
    };

    // Get org name
    const getOrgName = () => {
        return orgName || 'Your Clinic';
    };

    // Maya's saved script for this location
    const [voiceConfig, setVoiceConfig] = useState(null);

    useEffect(() => {
        if (activeTab !== 'script' || !locationId) return;
        supabase
            .from('voice_flow_configs')
            .select('voice_name, supported_languages, system_instruction')
            .eq('location_id', locationId)
            .maybeSingle()
            .then(({ data }) => setVoiceConfig(data));
    }, [activeTab, locationId]);

    // --- Org status check ---
    const [orgStatus, setOrgStatus] = useState(null);

    useEffect(() => {
        if (user?.orgId) {
            supabase
                .from('organizations')
                .select('status')
                .eq('id', user.orgId)
                .single()
                .then(({ data }) => setOrgStatus(data?.status || 'active'));
        }
    }, [user?.orgId]);

    // 1. Loading guard — prevents flash while fetching org status
    if (orgStatus === null) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2"
                    style={{ borderColor: theme.accentPrimary }} />
            </div>
        );
    }

    // 2. Onboarding wizard — replaces dashboard for pending orgs
    if (orgStatus === 'pending_setup') {
        return (
            <div className="min-h-screen" style={{ background: theme.bgPrimary }}>
                <NavBar currentView="CLINIC_ADMIN" onNavigate={() => {}} />
                <OnboardingWizard
                    orgId={user?.orgId}
                    locationId={locationId}
                    clinicName={getOrgName()}
                    onComplete={() => setOrgStatus('active')}
                />
            </div>
        );
    }

    // 3. Normal dashboard render
    const tabs = [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'patients', label: 'Patient Inquiries', icon: Users },
        { id: 'calls', label: 'Call Logs', icon: Phone },
        { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
        ...(locations.find(l => l.id === locationId)?.whatsapp_number
            ? [{ id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle }]
            : []),
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        // Needs a Gemini key in the browser, which the published site must never carry
        ...(import.meta.env.VITE_GEMINI_API_KEY
            ? [{ id: 'testing', label: 'Testing', icon: TestTube }]
            : []),
        { id: 'script', label: 'Voice Script', icon: FileText },
        ...(['org_owner', 'clinic_admin', 'platform_admin'].includes(user?.role)
            ? [{ id: 'billing', label: 'Billing', icon: CreditCard }]
            : []),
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
                        <p style={{ color: theme.textMuted }}>
                            Welcome, {user?.firstName || user?.username} — {getLocationName()}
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

                {/* Active Phone Number Display */}
                {locations.some(l => l.maya_number) && (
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
                                <span className="font-mono">{locations.find(l => l.maya_number)?.maya_number}</span>
                            </p>
                            <p className="text-sm mt-0.5" style={{ color: '#166534' }}>
                                Forward your business line to this number, or share it directly with patients.
                            </p>
                        </div>
                    </div>
                )}

                {locations.length > 0 && !locations.some(l => l.maya_number) && (
                    <div
                        className="mb-6 p-4 rounded-xl"
                        style={{ background: `${theme.accentPrimary}12`, border: `1px solid ${theme.accentPrimary}40` }}
                    >
                        <p className="font-semibold text-sm" style={{ color: theme.textPrimary }}>
                            Your setup is saved. Maya isn&apos;t answering calls yet.
                        </p>
                        <p className="text-sm mt-0.5" style={{ color: theme.textMuted }}>
                            Next, the Healix team will connect your phone line. You keep your clinic&apos;s number.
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
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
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
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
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
                                        <p className="text-sm" style={{ color: theme.textMuted }}>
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
                            <PatientInquiryTable clinicId={locationId} orgId={user?.orgId} specialtyKey={specialtyKey} />
                        </div>
                    )}

                    {activeTab === 'calls' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Call Logs
                            </h2>
                            <CallLogsTab locationId={locationId} />
                        </div>
                    )}

                    {activeTab === 'prescriptions' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Prescriptions
                            </h2>
                            <PrescriptionList
                                locationId={locationId}
                                orgId={user?.orgId}
                                specialtyKey={specialtyKey}
                            />
                        </div>
                    )}

                    {activeTab === 'whatsapp' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                WhatsApp Messages
                            </h2>
                            <WhatsAppLogsTab locationId={locationId} />
                        </div>
                    )}

                    {activeTab === 'analytics' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
                                Analytics & Performance
                            </h2>
                            <Suspense fallback={<div style={{ padding: '40px', textAlign: 'center', color: theme.textMuted }}>Loading analytics...</div>}>
                                <AnalyticsDashboard clinicId={locationId} />
                            </Suspense>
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

                    {activeTab === 'billing' && <ClinicBilling orgId={user?.orgId} />}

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
                                    <p className="text-sm" style={{ color: theme.textMuted }}>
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
                                        fontFamily: 'monospace',
                                        whiteSpace: 'pre-wrap'
                                    }}
                                >
                                    {voiceConfig
                                        ? `Voice: ${voiceConfig.voice_name}
Languages: ${languageNames(voiceConfig.supported_languages || []).join(', ')}

${voiceConfig.system_instruction || 'Using the standard script for your specialty.'}`
                                        : 'No script has been saved for this location yet.'}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
