/**
 * Patient Inquiry Service
 * Handles patient inquiry CRUD operations with clinic isolation
 * Uses Supabase as the database backend
 */

import { supabase } from './supabaseClient';

/**
 * Create a new patient inquiry
 * @param {Object} inquiryData - Patient inquiry data
 * @param {string} clinicId - Clinic identifier
 * @returns {Promise<string>} Created inquiry ID
 */
export async function createInquiry(inquiryData, clinicId) {
    try {
        const inquiry = {
            // Patient Data
            first_name: inquiryData.firstName,
            last_name: inquiryData.lastName,
            email: inquiryData.email,
            phone_number: inquiryData.phoneNumber,
            insurance_provider: inquiryData.insuranceProvider || 'Not provided',
            reason_for_visit: inquiryData.reasonForVisit,

            // Clinic Association
            clinic_id: clinicId,

            // Call Metadata
            call_id: inquiryData.callId || `call_${Date.now()}`,
            call_source: inquiryData.callSource || 'portal_voice',
            call_start_time: inquiryData.callStartTime || new Date().toISOString(),
            call_end_time: inquiryData.callEndTime || new Date().toISOString(),
            call_duration: inquiryData.callDuration || 0,
            transcript: inquiryData.transcript || [],

            // Notification Status
            email_sent: false,

            // Status Tracking
            status: 'new',
            is_test: inquiryData.isTest || false
        };

        const { data, error } = await supabase
            .from('patient_inquiries')
            .insert(inquiry)
            .select()
            .single();

        if (error) throw error;

        console.log('Inquiry created with ID:', data.id);
        return data.id;
    } catch (error) {
        console.error('Error creating inquiry:', error);
        throw error;
    }
}

/**
 * Get all inquiries for a specific clinic
 * @param {string} clinicId - Clinic identifier
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Array of inquiries
 */
export async function getInquiriesByClinic(clinicId, options = {}) {
    try {
        const {
            includeTest = false,
            status = null,
            limitCount = 100
        } = options;

        let query = supabase
            .from('patient_inquiries')
            .select('*')
            .eq('clinic_id', clinicId)
            .order('created_at', { ascending: false });

        // Filter by status if provided
        if (status) {
            query = query.eq('status', status);
        }

        // Exclude test data unless explicitly included
        if (!includeTest) {
            query = query.eq('is_test', false);
        }

        // Add limit
        if (limitCount) {
            query = query.limit(limitCount);
        }

        const { data, error } = await query;
        if (error) throw error;

        // Map to camelCase for frontend compatibility
        return data.map(mapToCamelCase);
    } catch (error) {
        console.error('Error getting inquiries:', error);
        throw error;
    }
}

/**
 * Get a single inquiry by ID
 * @param {string} inquiryId - Inquiry document ID
 * @returns {Promise<Object|null>} Inquiry data or null
 */
export async function getInquiry(inquiryId) {
    try {
        const { data, error } = await supabase
            .from('patient_inquiries')
            .select('*')
            .eq('id', inquiryId)
            .single();

        if (error) {
            if (error.code === 'PGRST116') {
                console.log('No inquiry found with ID:', inquiryId);
                return null;
            }
            throw error;
        }

        return mapToCamelCase(data);
    } catch (error) {
        console.error('Error getting inquiry:', error);
        throw error;
    }
}

/**
 * Update inquiry status
 * @param {string} inquiryId - Inquiry document ID
 * @param {string} newStatus - New status ('new' | 'contacted' | 'scheduled' | 'cancelled')
 * @returns {Promise<void>}
 */
export async function updateInquiryStatus(inquiryId, newStatus) {
    try {
        const { error } = await supabase
            .from('patient_inquiries')
            .update({
                status: newStatus,
                updated_at: new Date().toISOString()
            })
            .eq('id', inquiryId);

        if (error) throw error;

        console.log(`Inquiry ${inquiryId} status updated to: ${newStatus}`);
    } catch (error) {
        console.error('Error updating inquiry status:', error);
        throw error;
    }
}

/**
 * Update inquiry email notification status
 * @param {string} inquiryId - Inquiry document ID
 * @param {boolean} sent - Whether email was sent successfully
 * @param {string|null} errorMsg - Error message if failed
 * @returns {Promise<void>}
 */
export async function updateEmailStatus(inquiryId, sent, errorMsg = null) {
    try {
        const update = {
            email_sent: sent,
            updated_at: new Date().toISOString()
        };

        if (sent) {
            update.email_sent_at = new Date().toISOString();
        }

        const { error } = await supabase
            .from('patient_inquiries')
            .update(update)
            .eq('id', inquiryId);

        if (error) throw error;

        console.log(`Inquiry ${inquiryId} email status updated`);
    } catch (error) {
        console.error('Error updating email status:', error);
        throw error;
    }
}

/**
 * Delete an inquiry
 * @param {string} inquiryId - Inquiry document ID
 * @returns {Promise<void>}
 */
export async function deleteInquiry(inquiryId) {
    try {
        const { error } = await supabase
            .from('patient_inquiries')
            .delete()
            .eq('id', inquiryId);

        if (error) throw error;

        console.log('Inquiry deleted:', inquiryId);
    } catch (error) {
        console.error('Error deleting inquiry:', error);
        throw error;
    }
}

/**
 * Get inquiry statistics for a clinic
 * @param {string} clinicId - Clinic identifier
 * @returns {Promise<Object>} Statistics object
 */
export async function getInquiryStats(clinicId) {
    try {
        const inquiries = await getInquiriesByClinic(clinicId, {
            includeTest: false,
            limitCount: null
        });

        const stats = {
            total: inquiries.length,
            new: inquiries.filter(i => i.status === 'new').length,
            contacted: inquiries.filter(i => i.status === 'contacted').length,
            scheduled: inquiries.filter(i => i.status === 'scheduled').length,
            cancelled: inquiries.filter(i => i.status === 'cancelled').length,
            emailsSent: inquiries.filter(i => i.emailSent).length,
            emailsFailed: inquiries.filter(i => !i.emailSent && i.status !== 'new').length
        };

        return stats;
    } catch (error) {
        console.error('Error getting inquiry stats:', error);
        throw error;
    }
}

/**
 * Get recent inquiries (last 7 days)
 * @param {string} clinicId - Clinic identifier
 * @param {number} days - Number of days to look back (default: 7)
 * @returns {Promise<Array>} Array of recent inquiries
 */
export async function getRecentInquiries(clinicId, days = 7) {
    try {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const { data, error } = await supabase
            .from('patient_inquiries')
            .select('*')
            .eq('clinic_id', clinicId)
            .eq('is_test', false)
            .gte('created_at', cutoffDate.toISOString())
            .order('created_at', { ascending: false });

        if (error) throw error;

        return data.map(mapToCamelCase);
    } catch (error) {
        console.error('Error getting recent inquiries:', error);
        throw error;
    }
}

/**
 * Search inquiries by patient name, email, or phone
 * @param {string} clinicId - Clinic identifier
 * @param {string} searchTerm - Search term
 * @returns {Promise<Array>} Array of matching inquiries
 */
export async function searchInquiries(clinicId, searchTerm) {
    try {
        // Supabase text search using ilike
        const lowerSearch = `%${searchTerm.toLowerCase()}%`;

        const { data, error } = await supabase
            .from('patient_inquiries')
            .select('*')
            .eq('clinic_id', clinicId)
            .eq('is_test', false)
            .or(`first_name.ilike.${lowerSearch},last_name.ilike.${lowerSearch},email.ilike.${lowerSearch},phone_number.ilike.${lowerSearch}`)
            .order('created_at', { ascending: false });

        if (error) throw error;

        return data.map(mapToCamelCase);
    } catch (error) {
        console.error('Error searching inquiries:', error);
        throw error;
    }
}

/**
 * Map database snake_case fields to camelCase for frontend
 */
function mapToCamelCase(inquiry) {
    return {
        id: inquiry.id,
        firstName: inquiry.first_name,
        lastName: inquiry.last_name,
        email: inquiry.email,
        phoneNumber: inquiry.phone_number,
        insuranceProvider: inquiry.insurance_provider,
        reasonForVisit: inquiry.reason_for_visit,
        clinicId: inquiry.clinic_id,
        callId: inquiry.call_id,
        callSource: inquiry.call_source,
        callStartTime: inquiry.call_start_time,
        callEndTime: inquiry.call_end_time,
        callDuration: inquiry.call_duration,
        transcript: inquiry.transcript,
        emailSent: inquiry.email_sent,
        emailSentAt: inquiry.email_sent_at,
        status: inquiry.status,
        isTest: inquiry.is_test,
        createdAt: inquiry.created_at,
        updatedAt: inquiry.updated_at
    };
}

export default {
    createInquiry,
    getInquiriesByClinic,
    getInquiry,
    updateInquiryStatus,
    updateEmailStatus,
    deleteInquiry,
    getInquiryStats,
    getRecentInquiries,
    searchInquiries
};
