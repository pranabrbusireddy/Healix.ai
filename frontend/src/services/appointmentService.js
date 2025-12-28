import { db } from './firebaseConfig';
import {
    collection,
    addDoc,
    getDocs,
    doc,
    updateDoc,
    deleteDoc,
    query,
    orderBy,
    where,
    Timestamp
} from 'firebase/firestore';

const APPOINTMENTS_COLLECTION = 'confirmed_appointments';
const PENDING_COLLECTION = 'pending_appointments';
const TIME_SLOTS_COLLECTION = 'time_slots';
const CALL_LOGS_COLLECTION = 'call_logs';

/**
 * APPOINTMENT MANAGEMENT SERVICE
 * 
 * Handles all appointment-related operations including:
 * - Pending appointments (waiting for approval)
 * - Confirmed appointments
 * - Time slot management
 * - Call analytics
 */

export const AppointmentService = {
    // ============================================
    // PENDING APPOINTMENTS (Waiting for Approval)
    // ============================================

    async createPendingAppointment(appointmentData) {
        try {
            const docRef = await addDoc(collection(db, PENDING_COLLECTION), {
                ...appointmentData,
                status: 'pending',
                createdAt: Timestamp.now(),
                updatedAt: Timestamp.now()
            });
            console.log(`[Appointments] Pending appointment created: ${docRef.id}`);
            return { success: true, id: docRef.id };
        } catch (error) {
            console.error('[Appointments] Error creating pending appointment:', error);
            return { success: false, error: error.message };
        }
    },

    async getPendingAppointments() {
        try {
            const q = query(
                collection(db, PENDING_COLLECTION),
                orderBy('createdAt', 'desc')
            );
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error('[Appointments] Error fetching pending:', error);
            return [];
        }
    },

    // ============================================
    // CONFIRMED APPOINTMENTS
    // ============================================

    async approveAppointment(pendingId, appointmentData) {
        try {
            // Create confirmed appointment
            const confirmedRef = await addDoc(collection(db, APPOINTMENTS_COLLECTION), {
                ...appointmentData,
                pendingId,
                status: 'confirmed',
                confirmedAt: Timestamp.now(),
                updatedAt: Timestamp.now()
            });

            // Delete from pending
            await deleteDoc(doc(db, PENDING_COLLECTION, pendingId));

            console.log(`[Appointments] Approved: ${confirmedRef.id}`);
            return {
                success: true,
                id: confirmedRef.id,
                message: 'Appointment confirmed successfully'
            };
        } catch (error) {
            console.error('[Appointments] Error approving:', error);
            return { success: false, error: error.message };
        }
    },

    async denyAppointment(pendingId, reason = '') {
        try {
            // Update status to denied before deleting (for record)
            await updateDoc(doc(db, PENDING_COLLECTION, pendingId), {
                status: 'denied',
                denialReason: reason,
                deniedAt: Timestamp.now()
            });

            // Optionally keep denied records or delete
            // await deleteDoc(doc(db, PENDING_COLLECTION, pendingId));

            console.log(`[Appointments] Denied: ${pendingId}`);
            return { success: true, message: 'Appointment denied' };
        } catch (error) {
            console.error('[Appointments] Error denying:', error);
            return { success: false, error: error.message };
        }
    },

    async getConfirmedAppointments(filters = {}) {
        try {
            let q = query(
                collection(db, APPOINTMENTS_COLLECTION),
                orderBy('appointmentDate', 'asc')
            );

            // Apply location filter if provided
            if (filters.location) {
                q = query(q, where('location', '==', filters.location));
            }

            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error('[Appointments] Error fetching confirmed:', error);
            return [];
        }
    },

    async updateAppointment(id, updates) {
        try {
            await updateDoc(doc(db, APPOINTMENTS_COLLECTION, id), {
                ...updates,
                updatedAt: Timestamp.now()
            });
            return { success: true };
        } catch (error) {
            console.error('[Appointments] Error updating:', error);
            return { success: false, error: error.message };
        }
    },

    // ============================================
    // TIME SLOT MANAGEMENT
    // ============================================

    async getTimeSlots(location, date) {
        try {
            const q = query(
                collection(db, TIME_SLOTS_COLLECTION),
                where('location', '==', location),
                where('date', '==', date)
            );
            const snapshot = await getDocs(q);

            if (snapshot.empty) {
                // Return default slots if none configured
                return this.getDefaultTimeSlots();
            }

            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error('[Appointments] Error fetching time slots:', error);
            return this.getDefaultTimeSlots();
        }
    },

    async saveTimeSlots(location, date, slots) {
        try {
            // Delete existing slots for this date/location
            const q = query(
                collection(db, TIME_SLOTS_COLLECTION),
                where('location', '==', location),
                where('date', '==', date)
            );
            const existing = await getDocs(q);
            for (const doc of existing.docs) {
                await deleteDoc(doc.ref);
            }

            // Add new slots
            for (const slot of slots) {
                await addDoc(collection(db, TIME_SLOTS_COLLECTION), {
                    location,
                    date,
                    time: slot.time,
                    isAvailable: slot.isAvailable,
                    provider: slot.provider || null,
                    updatedAt: Timestamp.now()
                });
            }

            return { success: true };
        } catch (error) {
            console.error('[Appointments] Error saving time slots:', error);
            return { success: false, error: error.message };
        }
    },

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
    // CALL ANALYTICS
    // ============================================

    async logCall(callData) {
        try {
            const docRef = await addDoc(collection(db, CALL_LOGS_COLLECTION), {
                ...callData,
                timestamp: Timestamp.now()
            });
            return { success: true, id: docRef.id };
        } catch (error) {
            console.error('[Appointments] Error logging call:', error);
            return { success: false, error: error.message };
        }
    },

    async getCallAnalytics(period = 'week') {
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

            const q = query(
                collection(db, CALL_LOGS_COLLECTION),
                where('timestamp', '>=', Timestamp.fromDate(startDate)),
                orderBy('timestamp', 'desc')
            );

            const snapshot = await getDocs(q);
            const calls = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            return {
                total: calls.length,
                calls,
                byDay: this.groupByDay(calls),
                byLocation: this.groupByLocation(calls)
            };
        } catch (error) {
            console.error('[Appointments] Error fetching analytics:', error);
            return { total: 0, calls: [], byDay: {}, byLocation: {} };
        }
    },

    groupByDay(calls) {
        return calls.reduce((acc, call) => {
            const date = call.timestamp?.toDate?.()?.toDateString?.() || 'Unknown';
            acc[date] = (acc[date] || 0) + 1;
            return acc;
        }, {});
    },

    groupByLocation(calls) {
        return calls.reduce((acc, call) => {
            const location = call.location || 'Unknown';
            acc[location] = (acc[location] || 0) + 1;
            return acc;
        }, {});
    },

    // ============================================
    // COMBINED STATS FOR DASHBOARD
    // ============================================

    async getDashboardStats() {
        try {
            const [pending, confirmed, todayCalls, weekCalls, monthCalls] = await Promise.all([
                this.getPendingAppointments(),
                this.getConfirmedAppointments(),
                this.getCallAnalytics('day'),
                this.getCallAnalytics('week'),
                this.getCallAnalytics('month')
            ]);

            return {
                pendingCount: pending.length,
                confirmedCount: confirmed.length,
                callsToday: todayCalls.total,
                callsThisWeek: weekCalls.total,
                callsThisMonth: monthCalls.total,
                pending,
                confirmed,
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
