/**
 * Appointment Service (Legacy)
 *
 * Note: This service is maintained for backward compatibility with AdminDashboard.
 * The new system uses patient inquiries instead of appointment scheduling.
 * Most features here are deprecated or return mock data.
 */

import { supabase } from './supabaseClient';

export const AppointmentService = {
    // ============================================
    // TIME SLOT MANAGEMENT (Still used by AdminDashboard)
    // ============================================

    getDefaultTimeSlots() {
        return [
            { time: '9:00 AM', isAvailable: true },
            { time: '9:30 AM', isAvailable: true },
            { time: '10:00 AM', isAvailable: true },
            { time: '10:30 AM', isAvailable: true },
            { time: '11:00 AM', isAvailable: true },
            { time: '11:30 AM', isAvailable: true },
            { time: '1:00 PM', isAvailable: true },
            { time: '1:30 PM', isAvailable: true },
            { time: '2:00 PM', isAvailable: true },
            { time: '2:30 PM', isAvailable: true },
            { time: '3:00 PM', isAvailable: true },
            { time: '3:30 PM', isAvailable: true },
            { time: '4:00 PM', isAvailable: true },
            { time: '4:30 PM', isAvailable: true }
        ];
    },

    // ============================================
    // DEPRECATED - Use inquiryService instead
    // ============================================

    async createPendingAppointment(appointmentData) {
        console.warn('AppointmentService.createPendingAppointment is deprecated. Use inquiryService.createInquiry instead.');
        return { success: false, error: 'Deprecated - use inquiryService' };
    },

    async getPendingAppointments() {
        console.warn('AppointmentService.getPendingAppointments is deprecated. Use inquiryService.getInquiriesByClinic instead.');
        return [];
    },

    async approveAppointment(pendingId, appointmentData) {
        console.warn('AppointmentService.approveAppointment is deprecated.');
        return { success: false, error: 'Deprecated' };
    },

    async denyAppointment(pendingId, reason = '') {
        console.warn('AppointmentService.denyAppointment is deprecated.');
        return { success: false, error: 'Deprecated' };
    },

    async getConfirmedAppointments(filters = {}) {
        console.warn('AppointmentService.getConfirmedAppointments is deprecated.');
        return [];
    },

    async updateAppointment(id, updates) {
        console.warn('AppointmentService.updateAppointment is deprecated.');
        return { success: false, error: 'Deprecated' };
    },

    async getTimeSlots(location, date) {
        // Return default slots
        return this.getDefaultTimeSlots();
    },

    async saveTimeSlots(location, date, slots) {
        console.warn('AppointmentService.saveTimeSlots is deprecated.');
        return { success: false, error: 'Deprecated' };
    },

    // ============================================
    // CALL ANALYTICS - Using Supabase
    // ============================================

    async logCall(callData) {
        try {
            const { data, error } = await supabase
                .from('call_logs')
                .insert({
                    clinic_id: callData.clinicId,
                    call_sid: callData.callSid,
                    from_number: callData.fromNumber,
                    to_number: callData.toNumber,
                    status: callData.status,
                    duration: callData.duration || 0,
                    transcript: callData.transcript || []
                })
                .select()
                .single();

            if (error) throw error;

            return { success: true, id: data.id };
        } catch (error) {
            console.error('[Appointments] Error logging call:', error);
            return { success: false, error: error.message };
        }
    },

    async getCallAnalytics(period = 'week', clinicId = null) {
        try {
            const now = new Date();
            let startDate;

            switch (period) {
                case 'day':
                    startDate = new Date(now.setHours(0, 0, 0, 0));
                    break;
                case 'week':
                    startDate = new Date(now.setDate(now.getDate() - 7));
                    break;
                case 'month':
                    startDate = new Date(now.setMonth(now.getMonth() - 1));
                    break;
                default:
                    startDate = new Date(now.setDate(now.getDate() - 7));
            }

            let query = supabase
                .from('call_logs')
                .select('*')
                .gte('created_at', startDate.toISOString())
                .order('created_at', { ascending: false });

            if (clinicId) {
                query = query.eq('clinic_id', clinicId);
            }

            const { data, error } = await query;

            if (error) throw error;

            return {
                total: data.length,
                calls: data,
                byDay: this.groupByDay(data),
                byLocation: this.groupByLocation(data)
            };
        } catch (error) {
            console.error('[Appointments] Error fetching analytics:', error);
            return { total: 0, calls: [], byDay: {}, byLocation: {} };
        }
    },

    groupByDay(calls) {
        return calls.reduce((acc, call) => {
            const date = new Date(call.created_at).toDateString();
            acc[date] = (acc[date] || 0) + 1;
            return acc;
        }, {});
    },

    groupByLocation(calls) {
        return calls.reduce((acc, call) => {
            const location = call.clinic_id || 'Unknown';
            acc[location] = (acc[location] || 0) + 1;
            return acc;
        }, {});
    },

    // ============================================
    // DASHBOARD STATS
    // ============================================

    async getDashboardStats(clinicId = null) {
        try {
            const [todayCalls, weekCalls, monthCalls] = await Promise.all([
                this.getCallAnalytics('day', clinicId),
                this.getCallAnalytics('week', clinicId),
                this.getCallAnalytics('month', clinicId)
            ]);

            return {
                pendingCount: 0,
                confirmedCount: 0,
                callsToday: todayCalls.total,
                callsThisWeek: weekCalls.total,
                callsThisMonth: monthCalls.total,
                pending: [],
                confirmed: [],
                recentCalls: weekCalls.calls.slice(0, 20)
            };
        } catch (error) {
            console.error('[Appointments] Error fetching dashboard stats:', error);
            return {
                pendingCount: 0,
                confirmedCount: 0,
                callsToday: 0,
                callsThisWeek: 0,
                callsThisMonth: 0,
                pending: [],
                confirmed: [],
                recentCalls: []
            };
        }
    }
};

export default AppointmentService;
