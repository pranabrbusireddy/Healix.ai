import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import {
    getAllClinics,
    getClinicDetail,
    activateClinic,
    suspendClinic,
    reactivateClinic,
} from '../../services/adminService';
import {
    Building2, MapPin, Mail, Phone, Users, Clock,
    CheckCircle, AlertCircle, XCircle, Loader, Search,
    ChevronDown, ChevronUp, Zap, Pause, Play, Eye
} from 'lucide-react';

const STATUS_CONFIG = {
    pending_setup: { label: 'Pending Setup', color: '#ca8a04', bg: '#fef9c3' },
    active: { label: 'Active', color: '#16a34a', bg: '#dcfce7' },
    suspended: { label: 'Suspended', color: '#dc2626', bg: '#fef2f2' },
    cancelled: { label: 'Cancelled', color: '#6b7280', bg: '#f3f4f6' },
};

const AGENT_STATUS_CONFIG = {
    inactive: { label: 'Inactive', color: '#6b7280' },
    provisioning: { label: 'Provisioning...', color: '#ca8a04' },
    active: { label: 'Active', color: '#16a34a' },
    paused: { label: 'Paused', color: '#f59e0b' },
    error: { label: 'Error', color: '#dc2626' },
};

export default function ClinicManagement() {
    const { theme } = useTheme();
    const { user } = useAuth();
    const [clinics, setClinics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedOrg, setExpandedOrg] = useState(null);
    const [expandedDetail, setExpandedDetail] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);

    useEffect(() => {
        loadClinics();
    }, [filterStatus]);

    const loadClinics = async () => {
        setLoading(true);
        try {
            const data = await getAllClinics({
                status: filterStatus || undefined,
                search: searchTerm || undefined,
            });
            setClinics(data.clinics || []);
        } catch (err) {
            console.error('Failed to load clinics:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        loadClinics();
    };

    const handleActivate = async (orgId) => {
        setActionLoading(orgId);
        try {
            await activateClinic(orgId, user?.userId);
            await loadClinics();
            if (expandedOrg === orgId) {
                const detail = await getClinicDetail(orgId);
                setExpandedDetail(detail);
            }
        } catch (err) {
            alert(`Activation failed: ${err.message}`);
        } finally {
            setActionLoading(null);
        }
    };

    const handleSuspend = async (orgId) => {
        if (!confirm('Are you sure you want to suspend this clinic?')) return;
        setActionLoading(orgId);
        try {
            await suspendClinic(orgId, user?.userId);
            await loadClinics();
        } catch (err) {
            alert(`Suspend failed: ${err.message}`);
        } finally {
            setActionLoading(null);
        }
    };

    const handleReactivate = async (orgId) => {
        setActionLoading(orgId);
        try {
            await reactivateClinic(orgId, user?.userId);
            await loadClinics();
        } catch (err) {
            alert(`Reactivation failed: ${err.message}`);
        } finally {
            setActionLoading(null);
        }
    };

    const toggleExpand = async (orgId) => {
        if (expandedOrg === orgId) {
            setExpandedOrg(null);
            setExpandedDetail(null);
            return;
        }
        setExpandedOrg(orgId);
        try {
            const detail = await getClinicDetail(orgId);
            setExpandedDetail(detail);
        } catch (err) {
            console.error('Failed to load detail:', err);
        }
    };

    const card = {
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
    };

    return (
        <div className="space-y-6">
            {/* Filters */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                <form onSubmit={handleSearch} className="flex gap-2">
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: theme.textPrimaryMuted }} />
                        <input
                            type="text"
                            placeholder="Search clinics..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2 rounded-lg border"
                            style={{ ...card, color: theme.text, minWidth: 220 }}
                        />
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-lg font-medium" style={{ background: theme.accentPrimary, color: 'white' }}>
                        Search
                    </button>
                </form>

                <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-4 py-2 rounded-lg border font-medium"
                    style={{ ...card, color: theme.text }}
                >
                    <option value="">All Statuses</option>
                    <option value="pending_setup">Pending Setup</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                </select>
            </div>

            {/* Clinics List */}
            {loading ? (
                <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                    <Loader size={24} className="animate-spin mx-auto mb-2" />
                    Loading clinics...
                </div>
            ) : clinics.length === 0 ? (
                <div className="p-8 rounded-2xl text-center" style={card}>
                    <Building2 size={48} className="mx-auto mb-4" style={{ color: theme.textPrimaryMuted }} />
                    <p style={{ color: theme.textPrimaryMuted }}>No clinics found.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {clinics.map((clinic) => {
                        const statusCfg = STATUS_CONFIG[clinic.status] || STATUS_CONFIG.pending_setup;
                        const isExpanded = expandedOrg === clinic.id;

                        return (
                            <div key={clinic.id} className="rounded-2xl overflow-hidden" style={card}>
                                {/* Clinic Row */}
                                <div className="p-4 flex flex-wrap items-center gap-4">
                                    {/* Name & Info */}
                                    <div className="flex-1 min-w-[200px]">
                                        <div className="flex items-center gap-2 mb-1">
                                            <Building2 size={18} style={{ color: theme.accentPrimary }} />
                                            <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                                                {clinic.name}
                                            </h3>
                                        </div>
                                        <div className="flex items-center gap-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            <span className="flex items-center gap-1">
                                                <Mail size={12} /> {clinic.business_email}
                                            </span>
                                            {clinic.city && (
                                                <span className="flex items-center gap-1">
                                                    <MapPin size={12} /> {clinic.city}{clinic.state ? `, ${clinic.state}` : ''}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Stats */}
                                    <div className="flex gap-4 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                        <span className="flex items-center gap-1">
                                            <Users size={14} /> {clinic.locationCount || 0} loc
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Zap size={14} /> {clinic.activeAgents || 0} agents
                                        </span>
                                    </div>

                                    {/* Status Badge */}
                                    <span
                                        className="px-3 py-1 rounded-full text-xs font-semibold"
                                        style={{ background: statusCfg.bg, color: statusCfg.color }}
                                    >
                                        {statusCfg.label}
                                    </span>

                                    {/* Plan */}
                                    <span className="text-xs font-medium px-2 py-1 rounded" style={{
                                        background: theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                        color: theme.textPrimary,
                                    }}>
                                        {(clinic.billing_plan || clinic.plan || 'free').toUpperCase()}
                                    </span>

                                    {/* Actions */}
                                    <div className="flex gap-2">
                                        {clinic.status === 'pending_setup' && (
                                            <button
                                                onClick={() => handleActivate(clinic.id)}
                                                disabled={actionLoading === clinic.id}
                                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium text-white transition-all hover:shadow-lg"
                                                style={{ background: '#16a34a' }}
                                            >
                                                {actionLoading === clinic.id ? <Loader size={14} className="animate-spin" /> : <Zap size={14} />}
                                                Activate
                                            </button>
                                        )}
                                        {clinic.status === 'active' && (
                                            <button
                                                onClick={() => handleSuspend(clinic.id)}
                                                disabled={actionLoading === clinic.id}
                                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium text-white"
                                                style={{ background: '#dc2626' }}
                                            >
                                                <Pause size={14} /> Suspend
                                            </button>
                                        )}
                                        {clinic.status === 'suspended' && (
                                            <button
                                                onClick={() => handleReactivate(clinic.id)}
                                                disabled={actionLoading === clinic.id}
                                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium text-white"
                                                style={{ background: '#16a34a' }}
                                            >
                                                <Play size={14} /> Reactivate
                                            </button>
                                        )}
                                        <button
                                            onClick={() => toggleExpand(clinic.id)}
                                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium"
                                            style={{ background: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)', color: theme.textPrimary }}
                                        >
                                            <Eye size={14} />
                                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </button>
                                    </div>
                                </div>

                                {/* Expanded Detail */}
                                {isExpanded && expandedDetail && (
                                    <div className="px-4 pb-4 border-t" style={{ borderColor: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                            {/* Locations */}
                                            <div>
                                                <h4 className="font-semibold mb-2 text-sm" style={{ color: theme.textPrimary }}>
                                                    Locations ({(expandedDetail.locations || []).length})
                                                </h4>
                                                <div className="space-y-2">
                                                    {(expandedDetail.locations || []).map((loc) => {
                                                        const agentCfg = AGENT_STATUS_CONFIG[loc.agent_status] || AGENT_STATUS_CONFIG.inactive;
                                                        return (
                                                            <div key={loc.id} className="p-3 rounded-lg" style={{
                                                                background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                                            }}>
                                                                <div className="flex justify-between items-center">
                                                                    <span className="font-medium text-sm" style={{ color: theme.textPrimary }}>
                                                                        {loc.name}
                                                                    </span>
                                                                    <span className="text-xs font-medium" style={{ color: agentCfg.color }}>
                                                                        {agentCfg.label}
                                                                    </span>
                                                                </div>
                                                                {loc.twilio_number && (
                                                                    <div className="flex items-center gap-1 mt-1 text-xs" style={{ color: theme.textPrimaryMuted }}>
                                                                        <Phone size={10} /> {loc.twilio_number}
                                                                    </div>
                                                                )}
                                                                {loc.agent_key && (
                                                                    <div className="mt-1 text-xs font-mono" style={{ color: theme.textPrimaryMuted }}>
                                                                        Key: {loc.agent_key.substring(0, 8)}...
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Stats & Users */}
                                            <div>
                                                <h4 className="font-semibold mb-2 text-sm" style={{ color: theme.textPrimary }}>
                                                    Stats
                                                </h4>
                                                <div className="grid grid-cols-2 gap-2 mb-4">
                                                    <div className="p-3 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                                        <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>Inquiries</p>
                                                        <p className="text-lg font-bold" style={{ color: theme.textPrimary }}>
                                                            {expandedDetail.stats?.totalInquiries || 0}
                                                        </p>
                                                    </div>
                                                    <div className="p-3 rounded-lg" style={{ background: `${theme.accentPrimary}10` }}>
                                                        <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>Calls</p>
                                                        <p className="text-lg font-bold" style={{ color: theme.textPrimary }}>
                                                            {expandedDetail.stats?.totalCalls || 0}
                                                        </p>
                                                    </div>
                                                </div>

                                                <h4 className="font-semibold mb-2 text-sm" style={{ color: theme.textPrimary }}>
                                                    Users ({(expandedDetail.users || []).length})
                                                </h4>
                                                {(expandedDetail.users || []).map((u) => (
                                                    <div key={u.id} className="flex justify-between items-center py-1 text-sm">
                                                        <span style={{ color: theme.textPrimary }}>{u.email}</span>
                                                        <span className="text-xs font-medium px-2 py-0.5 rounded" style={{
                                                            background: theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                                            color: theme.textPrimaryMuted,
                                                        }}>{u.role}</span>
                                                    </div>
                                                ))}

                                                {/* Onboarding Timeline */}
                                                {(expandedDetail.onboardingEvents || []).length > 0 && (
                                                    <>
                                                        <h4 className="font-semibold mb-2 mt-4 text-sm" style={{ color: theme.textPrimary }}>
                                                            Timeline
                                                        </h4>
                                                        <div className="space-y-1">
                                                            {(expandedDetail.onboardingEvents || []).slice(0, 5).map((ev) => (
                                                                <div key={ev.id} className="flex items-center gap-2 text-xs" style={{ color: theme.textPrimaryMuted }}>
                                                                    <Clock size={10} />
                                                                    <span>{new Date(ev.created_at).toLocaleString()}</span>
                                                                    <span className="font-medium" style={{ color: theme.textPrimary }}>{ev.event_type}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
