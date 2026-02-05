import { useState, useEffect } from 'react';
import { Users, PhoneIncoming, FileText, Clock, ArrowUpRight, Search, Calendar, Mail, Phone, User } from 'lucide-react';
import { supabase } from '../services/supabase';

export default function Dashboard() {
    const [appointments, setAppointments] = useState([]);
    const [filteredAppointments, setFilteredAppointments] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [stats, setStats] = useState({ total: 0, pending: 0, confirmed: 0 });
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAppointments();
    }, []);

    useEffect(() => {
        // Filter appointments based on search term
        if (searchTerm) {
            const filtered = appointments.filter(apt =>
                apt.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                apt.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                apt.phone?.includes(searchTerm) ||
                apt.reason?.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setFilteredAppointments(filtered);
        } else {
            setFilteredAppointments(appointments);
        }
    }, [searchTerm, appointments]);

    async function fetchAppointments() {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('appointments')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            setAppointments(data || []);
            setFilteredAppointments(data || []);

            // Calculate stats
            const total = data?.length || 0;
            const pending = data?.filter(apt => apt.status === 'pending').length || 0;
            const confirmed = data?.filter(apt => apt.status === 'confirmed' || apt.status === 'scheduled').length || 0;

            setStats({ total, pending, confirmed });
            setError(null);
        } catch (err) {
            console.error('Dashboard Error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function getStatusColor(status) {
        switch (status) {
            case 'pending': return 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/30';
            case 'confirmed':
            case 'scheduled': return 'bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30';
            case 'completed': return 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/30';
            case 'cancelled': return 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30';
            default: return 'bg-gray-500/20 text-gray-600 dark:text-gray-400 border-gray-500/30';
        }
    }

    return (
        <div className="space-y-8 animate-fade-in relative h-full flex flex-col">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 -z-10 w-96 h-96 bg-primary/10 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass-panel p-6 relative overflow-hidden group animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
                    <div className="absolute -right-3 -bottom-3 opacity-[0.08] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
                        <Calendar size={56} className="text-gray-900 dark:text-gray-100" />
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="p-2 bg-indigo-500/20 rounded-lg text-primary flex-shrink-0">
                            <Calendar size={18} />
                        </div>
                        <span className="text-gray-500 dark:text-gray-400 font-medium text-sm">Total Appointments</span>
                    </div>
                    <h2 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">{stats.total}</h2>
                </div>

                <div className="glass-panel p-6 relative overflow-hidden group animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                    <div className="absolute -right-3 -bottom-3 opacity-[0.08] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
                        <Clock size={56} className="text-gray-900 dark:text-gray-100" />
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="p-2 bg-yellow-500/20 rounded-lg text-yellow-400 flex-shrink-0">
                            <Clock size={18} />
                        </div>
                        <span className="text-gray-500 dark:text-gray-400 font-medium text-sm">Pending</span>
                    </div>
                    <h2 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">{stats.pending}</h2>
                </div>

                <div className="glass-panel p-6 relative overflow-hidden group animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
                    <div className="absolute -right-3 -bottom-3 opacity-[0.08] group-hover:opacity-[0.12] transition-opacity pointer-events-none">
                        <Users size={56} className="text-gray-900 dark:text-gray-100" />
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="p-2 bg-emerald-500/20 rounded-lg text-emerald-400 flex-shrink-0">
                            <Users size={18} />
                        </div>
                        <span className="text-gray-500 dark:text-gray-400 font-medium text-sm">Confirmed</span>
                    </div>
                    <h2 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">{stats.confirmed}</h2>
                </div>
            </div>

            {/* Appointments List */}
            <div className="glass-panel flex-1 flex flex-col min-h-0 overflow-hidden animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
                <div className="p-6 border-b border-gray-200 dark:border-white/10 flex justify-between items-center bg-gray-50 dark:bg-white/5 transition-colors">
                    <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
                        <FileText className="text-gray-400" size={20} />
                        Appointments ({filteredAppointments.length})
                    </h3>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                        <input
                            type="text"
                            placeholder="Search appointments..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-warm-haze dark:bg-dark-bg border border-gray-200 dark:border-white/10 rounded-lg py-1.5 pl-9 pr-4 text-sm focus:border-primary/50 outline-none w-64 text-gray-900 dark:text-white placeholder-gray-400"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {loading && (
                        <div className="text-center py-12 text-gray-500">
                            <Clock size={32} className="opacity-30 mx-auto mb-4 animate-spin" />
                            <p>Loading appointments...</p>
                        </div>
                    )}

                    {error && <div className="text-accent-error p-4 text-center bg-accent-error/10 rounded-lg">{error}</div>}

                    {!loading && filteredAppointments.length === 0 && !error ? (
                        <div className="text-center py-12 text-gray-500 flex flex-col items-center gap-3">
                            <Calendar size={32} className="opacity-30" />
                            <p>No appointments found.</p>
                        </div>
                    ) : (
                        filteredAppointments.map((apt) => (
                            <div key={apt.id} className="border border-gray-100 dark:border-white/5 rounded-xl p-5 bg-white dark:bg-white/[0.02] hover:bg-gray-50 dark:hover:bg-white/[0.05] transition-colors shadow-sm dark:shadow-none">
                                {/* Header */}
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center text-primary font-bold border border-primary/20">
                                            {apt.full_name?.charAt(0) || '?'}
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-gray-900 dark:text-white">{apt.full_name || 'Unknown'}</h4>
                                            <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusColor(apt.status)}`}>
                                                {apt.status || 'pending'}
                                            </span>
                                        </div>
                                    </div>
                                    <span className="text-sm text-gray-400 font-mono">{formatDate(apt.created_at)}</span>
                                </div>

                                {/* Contact Info */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                        <Mail size={14} className="text-gray-400" />
                                        <span>{apt.email || 'N/A'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                        <Phone size={14} className="text-gray-400" />
                                        <span>{apt.phone || 'N/A'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                        <User size={14} className="text-gray-400" />
                                        <span>Insurance: {apt.insurance_provider || 'None'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                        <Calendar size={14} className="text-gray-400" />
                                        <span>{apt.preferred_date || 'N/A'} at {apt.preferred_time || 'N/A'}</span>
                                    </div>
                                </div>

                                {/* Reason */}
                                {apt.reason && (
                                    <div className="mb-4 p-3 bg-gray-50 dark:bg-white/5 rounded-lg">
                                        <p className="text-sm text-gray-700 dark:text-gray-300">
                                            <span className="font-semibold text-gray-900 dark:text-white">Reason:</span> {apt.reason}
                                        </p>
                                    </div>
                                )}

                                {/* Transcript */}
                                {apt.transcript && (
                                    <details className="group">
                                        <summary className="cursor-pointer text-sm text-primary hover:text-primary/80 font-medium list-none flex items-center gap-2">
                                            <FileText size={14} />
                                            <span>View Transcript</span>
                                        </summary>
                                        <div className="mt-3 bg-warm-haze dark:bg-dark-bg/50 rounded-lg p-4 text-sm border border-gray-100 dark:border-white/5 font-mono max-h-60 overflow-y-auto custom-scrollbar whitespace-pre-wrap text-gray-700 dark:text-gray-300">
                                            {apt.transcript}
                                        </div>
                                    </details>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
