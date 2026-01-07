import { useState, useEffect, useMemo } from 'react';
import {
    BarChart3, Phone, Calendar, Users, Clock, MapPin,
    Settings, CheckCircle, XCircle, TrendingUp, AlertCircle,
    Building2, Zap, Database, ArrowUpRight, ArrowDownLeft,
    Check, X, Bell, ChevronLeft, ChevronRight,
    CalendarDays, UserPlus, PhoneCall, Activity,
    DollarSign, Stethoscope, ClipboardList, Target
} from 'lucide-react';
import { DentrixService } from '../services/dentrixService';
import { AppointmentService } from '../services/appointmentService';
import { GoogleCalendarService } from '../services/googleCalendarService';
import { PatternPredictionService } from '../services/patternPredictionService';
import { useTheme } from '../context/ThemeContext';

export default function AdminDashboard({ patients }) {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('overview');
    const [dentrixEnabled, setDentrixEnabled] = useState(DentrixService.isEnabled());
    const [dentrixConfig, setDentrixConfig] = useState({ apiKey: '', practiceId: '' });
    const [configSaved, setConfigSaved] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState('Belle Mead Dental');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [timeSlots, setTimeSlots] = useState([]);
    const [pendingAppointments, setPendingAppointments] = useState([]);
    const [confirmedAppointments, setConfirmedAppointments] = useState([]);
    const [analyticsData, setAnalyticsData] = useState({ day: 0, week: 0, month: 0 });
    const [notification, setNotification] = useState(null);
    const [patternAnalysis, setPatternAnalysis] = useState(null);

    useEffect(() => {
        loadDashboardData();
        loadTimeSlots();
        analyzePatterns();
    }, [selectedLocation, selectedDate, patients]);

    const analyzePatterns = () => {
        const analysis = PatternPredictionService.analyzePatterns(patients);
        setPatternAnalysis(analysis);
    };

    const loadDashboardData = async () => {
        const pending = patients.filter(p => p.status === 'new' || p.status === 'scheduled');
        const confirmed = patients.filter(p => p.status === 'confirmed');
        setPendingAppointments(pending);
        setConfirmedAppointments(confirmed);

        const today = new Date().toDateString();
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        setAnalyticsData({
            day: patients.filter(p => new Date(p.timestamp).toDateString() === today).length,
            week: patients.filter(p => new Date(p.timestamp) >= weekAgo).length,
            month: patients.filter(p => new Date(p.timestamp) >= monthAgo).length
        });
    };

    const loadTimeSlots = () => {
        const defaults = AppointmentService.getDefaultTimeSlots();
        setTimeSlots(defaults.map(slot => ({ ...slot, patient: null })));
    };

    const toggleSlotAvailability = (index) => {
        setTimeSlots(prev => prev.map((slot, i) =>
            i === index ? { ...slot, isAvailable: !slot.isAvailable } : slot
        ));
    };

    const handleApprove = async (appointment) => {
        const calendarResult = await GoogleCalendarService.createEvent(appointment);
        setPendingAppointments(prev => prev.filter(p => p.id !== appointment.id));
        setConfirmedAppointments(prev => [...prev, { ...appointment, status: 'confirmed' }]);
        showNotification('success', `Appointment confirmed for ${appointment.firstName} ${appointment.lastName}`);
        if (calendarResult.calendarUrl) {
            window.open(calendarResult.calendarUrl, '_blank');
        }
    };

    const handleDeny = async (appointment) => {
        setPendingAppointments(prev => prev.filter(p => p.id !== appointment.id));
        showNotification('info', `Appointment declined for ${appointment.firstName} ${appointment.lastName}`);
    };

    const showNotification = (type, message) => {
        setNotification({ type, message });
        setTimeout(() => setNotification(null), 5000);
    };

    const handleDentrixToggle = () => {
        if (dentrixEnabled) {
            DentrixService.disable();
            setDentrixEnabled(false);
        } else if (dentrixConfig.apiKey && dentrixConfig.practiceId) {
            const success = DentrixService.initialize(dentrixConfig);
            setDentrixEnabled(success);
        }
    };

    const handleSaveConfig = () => {
        localStorage.setItem('dentrix_config', JSON.stringify(dentrixConfig));
        setConfigSaved(true);
        setTimeout(() => setConfigSaved(false), 2000);
    };

    const kpis = useMemo(() => ({
        totalAppointments: patients.length,
        pending: pendingAppointments.length,
        confirmed: confirmedAppointments.length,
        callsToday: analyticsData.day,
        callsThisWeek: analyticsData.week,
        callsThisMonth: analyticsData.month,
        byLocation: patients.reduce((acc, p) => {
            acc[p.location] = (acc[p.location] || 0) + 1;
            return acc;
        }, {})
    }), [patients, pendingAppointments, confirmedAppointments, analyticsData]);

    const changeDate = (days) => {
        const current = new Date(selectedDate);
        current.setDate(current.getDate() + days);
        setSelectedDate(current.toISOString().split('T')[0]);
    };

    const cardStyle = {
        backgroundColor: theme.bgCard,
        borderColor: theme.border,
        backdropFilter: 'blur(12px)'
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'positive': return <TrendingUp className="w-4 h-4" style={{ color: theme.success }} />;
            case 'attention': return <AlertCircle className="w-4 h-4" style={{ color: theme.warning }} />;
            default: return <Activity className="w-4 h-4" style={{ color: theme.info }} />;
        }
    };

    const getCategoryIcon = (icon) => {
        const iconStyle = { color: theme.accentPrimary };
        switch (icon) {
            case 'activity': return <Activity className="w-5 h-5" style={iconStyle} />;
            case 'clock': return <Clock className="w-5 h-5" style={iconStyle} />;
            case 'calendar': return <Calendar className="w-5 h-5" style={iconStyle} />;
            case 'users': return <Users className="w-5 h-5" style={iconStyle} />;
            case 'dollar': return <DollarSign className="w-5 h-5" style={iconStyle} />;
            default: return <BarChart3 className="w-5 h-5" style={iconStyle} />;
        }
    };

    return (
        <div className="min-h-screen p-6 transition-colors duration-300 animate-fade-in" style={{ backgroundColor: theme.bgPrimary }}>
            {/* Notification Toast */}
            {notification && (
                <div
                    className="fixed top-24 right-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-3 border animate-notification-enter"
                    style={{
                        backgroundColor: notification.type === 'success' ? theme.successBg : theme.infoBg,
                        borderColor: notification.type === 'success' ? theme.success : theme.info
                    }}
                >
                    {notification.type === 'success' ? (
                        <CheckCircle className="w-5 h-5" style={{ color: theme.success }} />
                    ) : (
                        <Bell className="w-5 h-5" style={{ color: theme.info }} />
                    )}
                    <span style={{ color: theme.textPrimary }}>{notification.message}</span>
                    <button onClick={() => setNotification(null)} className="ml-2 transition-transform duration-200 hover:scale-110" style={{ color: theme.textMuted }}>
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-8 flex items-center justify-between animate-slide-down">
                    <div>
                        <h1 className="text-2xl font-semibold mb-1" style={{ color: theme.textPrimary }}>
                            Practice Management
                        </h1>
                        <p className="text-sm" style={{ color: theme.textSecondary }}>
                            Analytics, scheduling, and operational insights
                        </p>
                    </div>
                    <select
                        value={selectedLocation}
                        onChange={(e) => setSelectedLocation(e.target.value)}
                        className="px-4 py-2 rounded-xl text-sm border focus:outline-none transition-all duration-300 hover:scale-[1.02]"
                        style={{ backgroundColor: theme.bgInput, borderColor: theme.border, color: theme.textPrimary }}
                    >
                        <option value="Belle Mead Dental">Belle Mead Dental</option>
                        <option value="Reddington Dental">Reddington Dental</option>
                    </select>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 mb-6 overflow-x-auto pb-2 border-b animate-slide-up" style={{ borderColor: theme.border }}>
                    {[
                        { id: 'overview', label: 'Overview', icon: BarChart3 },
                        { id: 'insights', label: 'Insights', icon: Target },
                        { id: 'schedule', label: 'Schedule', icon: CalendarDays },
                        { id: 'approvals', label: 'Approvals', icon: ClipboardList, badge: pendingAppointments.length },
                        { id: 'analytics', label: 'Analytics', icon: Activity },
                        { id: 'integrations', label: 'Integrations', icon: Zap },
                        { id: 'settings', label: 'Settings', icon: Settings }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all duration-300 whitespace-nowrap border-b-2 -mb-[2px] hover:scale-[1.02] active:scale-[0.98]"
                            style={{
                                color: activeTab === tab.id ? theme.accentPrimary : theme.textSecondary,
                                borderColor: activeTab === tab.id ? theme.accentPrimary : 'transparent'
                            }}
                        >
                            <tab.icon className={`w-4 h-4 transition-transform duration-300 ${activeTab === tab.id ? 'scale-110' : ''}`} />
                            {tab.label}
                            {tab.badge > 0 && (
                                <span className="px-1.5 py-0.5 text-xs rounded-md animate-pulse-soft" style={{ backgroundColor: theme.warningBg, color: theme.warning }}>
                                    {tab.badge}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                {/* Overview Tab */}
                {activeTab === 'overview' && (
                    <div className="space-y-6 animate-fade-in">
                        {/* KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
                            <MetricCard icon={AlertCircle} label="Pending Review" value={kpis.pending} theme={theme} status="warning" />
                            <MetricCard icon={CheckCircle} label="Confirmed" value={kpis.confirmed} theme={theme} status="success" />
                            <MetricCard icon={PhoneCall} label="This Week" value={kpis.callsThisWeek} theme={theme} status="info" />
                            <MetricCard icon={Users} label="Total Patients" value={kpis.totalAppointments} theme={theme} status="default" />
                        </div>

                        {/* Quick Metrics */}
                        {patternAnalysis?.dentalMetrics && (
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
                                <div className="rounded-xl border p-4 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={cardStyle}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                            New Patient Rate
                                        </span>
                                        <UserPlus className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                                    </div>
                                    <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>
                                        {patternAnalysis.dentalMetrics.newPatientRate}%
                                    </p>
                                </div>
                                <div className="rounded-xl border p-4" style={cardStyle}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                            Avg Per Day
                                        </span>
                                        <Calendar className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                                    </div>
                                    <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>
                                        {patternAnalysis.dentalMetrics.avgAppointmentsPerDay}
                                    </p>
                                </div>
                                <div className="rounded-xl border p-4" style={cardStyle}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                            Confirmation Rate
                                        </span>
                                        <CheckCircle className="w-4 h-4" style={{ color: theme.success }} />
                                    </div>
                                    <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>
                                        {patternAnalysis.dentalMetrics.confirmationRate}%
                                    </p>
                                </div>
                                <div className="rounded-xl border p-4" style={cardStyle}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                            Peak Hour
                                        </span>
                                        <Clock className="w-4 h-4" style={{ color: theme.info }} />
                                    </div>
                                    <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>
                                        {patternAnalysis.peakTimes?.peakHour || 'N/A'}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Location & Activity */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="rounded-xl border p-5" style={cardStyle}>
                                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: theme.textPrimary }}>
                                    <MapPin className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                                    Volume by Location
                                </h3>
                                <div className="space-y-3">
                                    {Object.entries(kpis.byLocation).map(([location, count]) => (
                                        <div key={location}>
                                            <div className="flex items-center justify-between mb-1.5 text-sm">
                                                <span style={{ color: theme.textSecondary }}>{location}</span>
                                                <span className="font-medium" style={{ color: theme.textPrimary }}>{count}</span>
                                            </div>
                                            <div className="w-full h-2 rounded-full" style={{ backgroundColor: `${theme.textPrimary}10` }}>
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{ width: `${(count / (kpis.totalAppointments || 1)) * 100}%`, backgroundColor: theme.accentPrimary }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-xl border p-5" style={cardStyle}>
                                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: theme.textPrimary }}>
                                    <Clock className="w-4 h-4" style={{ color: theme.accentPrimary }} />
                                    Recent Appointments
                                </h3>
                                <div className="space-y-2">
                                    {patients.slice(0, 5).map((patient, i) => (
                                        <div key={patient.id || i} className="flex items-center justify-between py-2 border-b" style={{ borderColor: `${theme.border}50` }}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium" style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}>
                                                    {patient.firstName?.[0]}{patient.lastName?.[0]}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>{patient.firstName} {patient.lastName}</p>
                                                    <p className="text-xs" style={{ color: theme.textMuted }}>{patient.location}</p>
                                                </div>
                                            </div>
                                            <span className="text-xs px-2 py-1 rounded" style={{
                                                backgroundColor: patient.status === 'confirmed' ? theme.successBg : theme.warningBg,
                                                color: patient.status === 'confirmed' ? theme.success : theme.warning
                                            }}>
                                                {patient.status || 'pending'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Insights Tab */}
                {activeTab === 'insights' && (
                    <div className="space-y-6">
                        {/* Key Metrics */}
                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <div className="flex items-center justify-between mb-5">
                                <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>Practice Performance</h3>
                                <span className="text-xs px-2 py-1 rounded" style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}>
                                    Based on {patients.length} appointments
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {patternAnalysis?.insights?.map((insight, i) => (
                                    <div key={i} className="p-4 rounded-lg border" style={{ borderColor: theme.border, backgroundColor: `${theme.textPrimary}02` }}>
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                                {getCategoryIcon(insight.icon)}
                                                <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>
                                                    {insight.category}
                                                </span>
                                            </div>
                                            {getStatusIcon(insight.status)}
                                        </div>
                                        <p className="text-xl font-semibold mb-1" style={{ color: theme.textPrimary }}>{insight.value}</p>
                                        <p className="text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>{insight.title}</p>
                                        <p className="text-xs leading-relaxed" style={{ color: theme.textSecondary }}>{insight.description}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Recommendations */}
                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <h3 className="text-sm font-semibold mb-5" style={{ color: theme.textPrimary }}>Recommended Actions</h3>
                            <div className="space-y-4">
                                {patternAnalysis?.recommendations?.map((rec, i) => (
                                    <div key={i} className="p-4 rounded-lg border" style={{ borderColor: theme.border }}>
                                        <div className="flex items-center gap-3 mb-3">
                                            <span className={`text-xs font-medium px-2 py-1 rounded ${rec.priority === 'High' ? '' : ''}`} style={{
                                                backgroundColor: rec.priority === 'High' ? theme.warningBg : `${theme.accentPrimary}15`,
                                                color: rec.priority === 'High' ? theme.warning : theme.accentPrimary
                                            }}>
                                                {rec.priority} Priority
                                            </span>
                                            <span className="text-xs" style={{ color: theme.textMuted }}>{rec.category}</span>
                                        </div>
                                        <p className="text-sm font-medium mb-3" style={{ color: theme.textPrimary }}>{rec.title}</p>
                                        <ul className="space-y-1.5">
                                            {rec.actions.map((action, j) => (
                                                <li key={j} className="flex items-start gap-2 text-xs" style={{ color: theme.textSecondary }}>
                                                    <Check className="w-3 h-3 mt-0.5 flex-shrink-0" style={{ color: theme.success }} />
                                                    {action}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Weekly Trend */}
                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <div className="flex items-center justify-between mb-5">
                                <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>8-Week Volume Trend</h3>
                                {patternAnalysis?.weeklyTrend?.trend && (
                                    <div className="flex items-center gap-1 text-xs" style={{
                                        color: patternAnalysis.weeklyTrend.trend === 'increasing' ? theme.success :
                                            patternAnalysis.weeklyTrend.trend === 'decreasing' ? theme.error : theme.textMuted
                                    }}>
                                        {patternAnalysis.weeklyTrend.trend === 'increasing' ? <ArrowUpRight className="w-3 h-3" /> :
                                            patternAnalysis.weeklyTrend.trend === 'decreasing' ? <ArrowDownLeft className="w-3 h-3" /> : null}
                                        {patternAnalysis.weeklyTrend.trend}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-end justify-between h-40 gap-2">
                                {patternAnalysis?.weeklyTrend?.data?.map((week, i) => {
                                    const maxCount = Math.max(...(patternAnalysis?.weeklyTrend?.data?.map(w => w.count) || [1]));
                                    const height = maxCount > 0 ? (week.count / maxCount) * 100 : 10;
                                    return (
                                        <div key={i} className="flex-1 flex flex-col items-center gap-2">
                                            <span className="text-xs font-medium" style={{ color: theme.textPrimary }}>{week.count}</span>
                                            <div
                                                className="w-full rounded-t transition-all"
                                                style={{ height: `${Math.max(height, 8)}%`, backgroundColor: theme.accentPrimary }}
                                            />
                                            <span className="text-xs" style={{ color: theme.textMuted }}>{week.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* Schedule Tab */}
                {activeTab === 'schedule' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between rounded-xl border p-4" style={cardStyle}>
                            <button onClick={() => changeDate(-1)} className="p-2 rounded-lg" style={{ backgroundColor: `${theme.textPrimary}08` }}>
                                <ChevronLeft className="w-5 h-5" style={{ color: theme.textPrimary }} />
                            </button>
                            <div className="text-center">
                                <p className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
                                    {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                                </p>
                                <p className="text-sm" style={{ color: theme.textSecondary }}>{selectedLocation}</p>
                            </div>
                            <button onClick={() => changeDate(1)} className="p-2 rounded-lg" style={{ backgroundColor: `${theme.textPrimary}08` }}>
                                <ChevronRight className="w-5 h-5" style={{ color: theme.textPrimary }} />
                            </button>
                        </div>

                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <div className="flex items-center justify-between mb-5">
                                <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>Time Slot Availability</h3>
                                <button className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ backgroundColor: `${theme.accentPrimary}15`, color: theme.accentPrimary }}>
                                    Save Changes
                                </button>
                            </div>

                            <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-2">
                                {timeSlots.map((slot, index) => (
                                    <button
                                        key={index}
                                        onClick={() => toggleSlotAvailability(index)}
                                        className="p-3 rounded-lg border text-center transition-all hover:scale-[1.02]"
                                        style={{
                                            backgroundColor: slot.isAvailable ? `${theme.success}10` : `${theme.error}10`,
                                            borderColor: slot.isAvailable ? `${theme.success}40` : `${theme.error}40`
                                        }}
                                    >
                                        <p className="text-sm font-medium" style={{ color: slot.isAvailable ? theme.success : theme.error }}>
                                            {slot.time}
                                        </p>
                                        <p className="text-xs mt-0.5" style={{ color: theme.textMuted }}>
                                            {slot.isAvailable ? 'Open' : 'Blocked'}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Approvals Tab */}
                {activeTab === 'approvals' && (
                    <div className="space-y-6">
                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: theme.textPrimary }}>
                                Pending Confirmation
                                {pendingAppointments.length > 0 && (
                                    <span className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: theme.warningBg, color: theme.warning }}>
                                        {pendingAppointments.length}
                                    </span>
                                )}
                            </h3>

                            {pendingAppointments.length === 0 ? (
                                <div className="text-center py-12">
                                    <CheckCircle className="w-12 h-12 mx-auto mb-3" style={{ color: `${theme.success}30` }} />
                                    <p className="text-sm" style={{ color: theme.textSecondary }}>No pending appointments</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {pendingAppointments.map((apt, i) => (
                                        <div key={apt.id || i} className="flex items-center justify-between p-4 rounded-lg border" style={{ borderColor: theme.border }}>
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: theme.warningBg }}>
                                                    <UserPlus className="w-5 h-5" style={{ color: theme.warning }} />
                                                </div>
                                                <div>
                                                    <p className="font-medium" style={{ color: theme.textPrimary }}>{apt.firstName} {apt.lastName}</p>
                                                    <div className="flex items-center gap-3 text-xs mt-1" style={{ color: theme.textMuted }}>
                                                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{apt.location}</span>
                                                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{apt.appointmentTime || 'TBD'}</span>
                                                        <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{apt.phoneNumber}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => handleDeny(apt)} className="p-2 rounded-lg" style={{ backgroundColor: theme.errorBg, color: theme.error }}>
                                                    <X className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleApprove(apt)} className="px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2" style={{ backgroundColor: theme.success, color: '#fff' }}>
                                                    <Check className="w-4 h-4" />
                                                    Confirm
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Analytics Tab */}
                {activeTab === 'analytics' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="rounded-xl border p-5" style={{ ...cardStyle, borderColor: `${theme.info}30` }}>
                                <PhoneCall className="w-6 h-6 mb-3" style={{ color: theme.info }} />
                                <p className="text-3xl font-semibold" style={{ color: theme.textPrimary }}>{analyticsData.day}</p>
                                <p className="text-sm" style={{ color: theme.textSecondary }}>Today</p>
                            </div>
                            <div className="rounded-xl border p-5" style={{ ...cardStyle, borderColor: `${theme.accentPrimary}30` }}>
                                <Calendar className="w-6 h-6 mb-3" style={{ color: theme.accentPrimary }} />
                                <p className="text-3xl font-semibold" style={{ color: theme.textPrimary }}>{analyticsData.week}</p>
                                <p className="text-sm" style={{ color: theme.textSecondary }}>This Week</p>
                            </div>
                            <div className="rounded-xl border p-5" style={{ ...cardStyle, borderColor: '#a855f730' }}>
                                <TrendingUp className="w-6 h-6 mb-3" style={{ color: '#a855f7' }} />
                                <p className="text-3xl font-semibold" style={{ color: theme.textPrimary }}>{analyticsData.month}</p>
                                <p className="text-sm" style={{ color: theme.textSecondary }}>This Month</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Integrations Tab */}
                {activeTab === 'integrations' && (
                    <div className="space-y-4">
                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                                        <Calendar className="w-5 h-5" style={{ color: theme.accentPrimary }} />
                                    </div>
                                    <div>
                                        <p className="font-medium" style={{ color: theme.textPrimary }}>Google Calendar</p>
                                        <p className="text-xs" style={{ color: theme.textSecondary }}>Automatic appointment sync</p>
                                    </div>
                                </div>
                                <span className="flex items-center gap-1.5 text-xs px-2 py-1 rounded" style={{ backgroundColor: theme.successBg, color: theme.success }}>
                                    <CheckCircle className="w-3 h-3" />Connected
                                </span>
                            </div>
                        </div>

                        <div className="rounded-xl border p-5" style={cardStyle}>
                            <div className="flex items-center justify-between mb-5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#a855f715' }}>
                                        <Database className="w-5 h-5" style={{ color: '#a855f7' }} />
                                    </div>
                                    <div>
                                        <p className="font-medium" style={{ color: theme.textPrimary }}>Dentrix</p>
                                        <p className="text-xs" style={{ color: theme.textSecondary }}>Practice management sync</p>
                                    </div>
                                </div>
                                <button
                                    onClick={handleDentrixToggle}
                                    disabled={!dentrixConfig.apiKey || !dentrixConfig.practiceId}
                                    className="text-xs px-3 py-1.5 rounded-lg font-medium border"
                                    style={{
                                        backgroundColor: dentrixEnabled ? theme.errorBg : '#a855f715',
                                        color: dentrixEnabled ? theme.error : '#a855f7',
                                        borderColor: dentrixEnabled ? theme.error : '#a855f7',
                                        opacity: !dentrixConfig.apiKey || !dentrixConfig.practiceId ? 0.5 : 1
                                    }}
                                >
                                    {dentrixEnabled ? 'Disconnect' : 'Connect'}
                                </button>
                            </div>
                            <div className="space-y-3">
                                <input
                                    type="password"
                                    value={dentrixConfig.apiKey}
                                    onChange={(e) => setDentrixConfig({ ...dentrixConfig, apiKey: e.target.value })}
                                    placeholder="API Key"
                                    className="w-full px-3 py-2 rounded-lg text-sm border focus:outline-none"
                                    style={{ backgroundColor: theme.bgInput, borderColor: theme.border, color: theme.textPrimary }}
                                />
                                <input
                                    type="text"
                                    value={dentrixConfig.practiceId}
                                    onChange={(e) => setDentrixConfig({ ...dentrixConfig, practiceId: e.target.value })}
                                    placeholder="Practice ID"
                                    className="w-full px-3 py-2 rounded-lg text-sm border focus:outline-none"
                                    style={{ backgroundColor: theme.bgInput, borderColor: theme.border, color: theme.textPrimary }}
                                />
                                <button onClick={handleSaveConfig} className="text-xs px-3 py-1.5 rounded-lg" style={{ backgroundColor: `${theme.textPrimary}10`, color: theme.textPrimary }}>
                                    {configSaved ? 'Saved' : 'Save'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Settings Tab */}
                {activeTab === 'settings' && (
                    <div className="rounded-xl border p-5" style={cardStyle}>
                        <h3 className="text-sm font-semibold mb-4" style={{ color: theme.textPrimary }}>System Configuration</h3>
                        {[
                            { label: 'Voice Agent', desc: 'AI voice scheduling', enabled: true },
                            { label: 'Chat Assistant', desc: 'Text-based scheduling', enabled: true },
                            { label: 'Practice Analytics', desc: 'Performance insights', enabled: true },
                            { label: 'Auto-Confirm', desc: 'Automatic approval', enabled: false },
                            { label: 'Email Reminders', desc: 'Patient notifications', enabled: false }
                        ].map((setting, i) => (
                            <div key={i} className="flex items-center justify-between py-3 border-b last:border-0" style={{ borderColor: `${theme.border}50` }}>
                                <div>
                                    <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>{setting.label}</p>
                                    <p className="text-xs" style={{ color: theme.textMuted }}>{setting.desc}</p>
                                </div>
                                <ToggleSwitch enabled={setting.enabled} theme={theme} />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function MetricCard({ icon: Icon, label, value, theme, status }) {
    const statusColors = {
        warning: { bg: theme.warningBg, color: theme.warning },
        success: { bg: theme.successBg, color: theme.success },
        info: { bg: theme.infoBg, color: theme.info },
        default: { bg: `${theme.textPrimary}08`, color: theme.textSecondary }
    };
    const c = statusColors[status];

    return (
        <div className="rounded-xl border p-4" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium uppercase tracking-wide" style={{ color: theme.textMuted }}>{label}</span>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: c.bg }}>
                    <Icon className="w-4 h-4" style={{ color: c.color }} />
                </div>
            </div>
            <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>{value}</p>
        </div>
    );
}

function ToggleSwitch({ enabled, onChange, theme }) {
    const [isOn, setIsOn] = useState(enabled);

    return (
        <button
            onClick={() => { setIsOn(!isOn); onChange?.(!isOn); }}
            className="w-10 h-5 rounded-full transition-all"
            style={{ backgroundColor: isOn ? theme.accentPrimary : `${theme.textPrimary}20` }}
        >
            <div className="w-4 h-4 rounded-full shadow transition-transform" style={{ backgroundColor: theme.bgPrimary, transform: isOn ? 'translateX(22px)' : 'translateX(2px)' }} />
        </button>
    );
}
