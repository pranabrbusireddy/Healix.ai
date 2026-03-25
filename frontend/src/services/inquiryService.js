/**
 * Patient Inquiry Service
 * Handles patient inquiry CRUD operations with location isolation
 * Uses Supabase as the database backend
 */

import { supabase } from './supabaseClient';

/**
 * Create a new patient inquiry
 * @param {Object} inquiryData - Patient inquiry data
 * @param {string} locationId - Location UUID
 * @param {string} orgId - Organization UUID
 * @returns {Promise<string>} Created inquiry ID
 */
export async function createInquiry(inquiryData, locationId, orgId) {
    try {
        const inquiry = {
            // Patient Data
            first_name: inquiryData.firstName,
            last_name: inquiryData.lastName,
            email: inquiryData.email,
            phone_number: inquiryData.phoneNumber,
            insurance_provider: inquiryData.insuranceProvider || 'Not provided',
            reason_for_visit: inquiryData.reasonForVisit,

            // Location/Org Association
            location_id: locationId,
            org_id: orgId,

            // Language
            preferred_language: inquiryData.preferredLanguage || 'en',

            // Call Metadata
            call_source: inquiryData.callSource || 'portal_voice',
            call_duration: inquiryData.callDuration || 0,
            transcript: inquiryData.transcript || [],

            // Notification Status
            email_sent: false,

            // Status Tracking
            status: 'new'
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
 * Get all inquiries for a specific location
 * @param {string} locationId - Location UUID
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Array of inquiries
 */
export async function getInquiriesByClinic(locationId, options = {}) {
    try {
        const {
            includeTest = false,
            status = null,
            limitCount = 50,
            offset = 0,
        } = options;

        let query = supabase
            .from('patient_inquiries')
            .select('*', { count: 'exact' })
            .eq('location_id', locationId)
            .order('created_at', { ascending: false })
            .range(offset, offset + limitCount - 1);

        if (status) {
            query = query.eq('status', status);
        }

        const { data, error, count } = await query;
        if (error) throw error;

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
    } catch (error) {
        console.error('Error updating inquiry status:', error);
        throw error;
    }
}

/**
 * Update inquiry email notification status
 * @param {string} inquiryId - Inquiry document ID
 * @param {boolean} sent - Whether email was sent successfully
 * @returns {Promise<void>}
 */
export async function updateEmailStatus(inquiryId, sent) {
    try {
        const update = {
            email_sent: sent,
            updated_at: new Date().toISOString()
        };

        const { error } = await supabase
            .from('patient_inquiries')
            .update(update)
            .eq('id', inquiryId);

        if (error) throw error;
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
    } catch (error) {
        console.error('Error deleting inquiry:', error);
        throw error;
    }
}

/**
 * Get inquiry statistics for a location
 * @param {string} locationId - Location UUID
 * @returns {Promise<Object>} Statistics object
 */
export async function getInquiryStats(locationId) {
    try {
        const inquiries = await getInquiriesByClinic(locationId, {
            includeTest: false,
            limitCount: null
        });

        return {
            total: inquiries.length,
            new: inquiries.filter(i => i.status === 'new').length,
            contacted: inquiries.filter(i => i.status === 'contacted').length,
            scheduled: inquiries.filter(i => i.status === 'scheduled').length,
            cancelled: inquiries.filter(i => i.status === 'cancelled').length,
            emailsSent: inquiries.filter(i => i.emailSent).length,
            emailsFailed: inquiries.filter(i => !i.emailSent && i.status !== 'new').length
        };
    } catch (error) {
        console.error('Error getting inquiry stats:', error);
        throw error;
    }
}

/**
 * Get recent inquiries (last N days)
 * @param {string} locationId - Location UUID
 * @param {number} days - Number of days to look back (default: 7)
 * @returns {Promise<Array>} Array of recent inquiries
 */
export async function getRecentInquiries(locationId, days = 7) {
    try {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const { data, error } = await supabase
            .from('patient_inquiries')
            .select('*')
            .eq('location_id', locationId)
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
 * @param {string} locationId - Location UUID
 * @param {string} searchTerm - Search term
 * @returns {Promise<Array>} Array of matching inquiries
 */
export async function searchInquiries(locationId, searchTerm) {
    try {
        const lowerSearch = `%${searchTerm.toLowerCase()}%`;

        const { data, error } = await supabase
            .from('patient_inquiries')
            .select('*')
            .eq('location_id', locationId)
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
        locationId: inquiry.location_id,
        orgId: inquiry.org_id,
        preferredLanguage: inquiry.preferred_language,
        callSource: inquiry.call_source,
        callDuration: inquiry.call_duration,
        callId: inquiry.call_id,
        transcript: inquiry.transcript,
        recordingUrl: inquiry.recording_url,
        emailSent: inquiry.email_sent,
        status: inquiry.status,
        createdAt: inquiry.created_at,
        updatedAt: inquiry.updated_at
    };
}

/**
 * Map call log database fields to camelCase
 */
function mapCallLogToCamelCase(log) {
    return {
        id: log.id,
        orgId: log.org_id,
        locationId: log.location_id,
        callSid: log.call_sid,
        fromNumber: log.from_number,
        toNumber: log.to_number,
        duration: log.duration,
        status: log.status,
        transcript: log.transcript,
        recordingUrl: log.recording_url,
        patientDataCollected: log.patient_data_collected,
        preferredLanguage: log.preferred_language,
        qualityScore: log.quality_score,
        createdAt: log.created_at,
    };
}

/**
 * Get call logs for a specific location
 * @param {string} locationId - Location UUID
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Array of call logs
 */
export async function getCallLogsByLocation(locationId, options = {}) {
    try {
        const { limitCount = 100 } = options;

        let query = supabase
            .from('call_logs')
            .select('*')
            .eq('location_id', locationId)
            .order('created_at', { ascending: false });

        if (limitCount) {
            query = query.limit(limitCount);
        }

        const { data, error } = await query;
        if (error) throw error;

        return data.map(mapCallLogToCamelCase);
    } catch (error) {
        console.error('Error getting call logs:', error);
        throw error;
    }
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
    searchInquiries,
    getCallLogsByLocation
};
