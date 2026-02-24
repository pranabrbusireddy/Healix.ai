/**
 * Database Service
 * Handles all database operations using Supabase
 * Multi-tenant: queries filter by org_id / location_id (UUIDs)
 */

import { supabase } from './supabaseClient';

// ============================================
// ORGANIZATIONS
// ============================================

/**
 * Get organization by ID
 */
export async function getOrganization(orgId) {
    const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', orgId)
        .single();

    if (error) throw error;
    return data;
}

// ============================================
// LOCATIONS
// ============================================

/**
 * Get all locations for an organization
 */
export async function getLocations(orgId) {
    const { data, error } = await supabase
        .from('clinic_locations')
        .select('*')
        .eq('org_id', orgId)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
}

/**
 * Get a single location by ID
 */
export async function getLocation(locationId) {
    const { data, error } = await supabase
        .from('clinic_locations')
        .select('*')
        .eq('id', locationId)
        .single();

    if (error) throw error;
    return data;
}

// ============================================
// PATIENT INQUIRIES
// ============================================

/**
 * Get patient inquiries by location
 */
export async function getPatientInquiries(locationId, options = {}) {
    let query = supabase
        .from('patient_inquiries')
        .select('*')
        .eq('location_id', locationId)
        .order('created_at', { ascending: false });

    if (options.status) {
        query = query.eq('status', options.status);
    }

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Get patient inquiries for entire org
 */
export async function getPatientInquiriesByOrg(orgId, options = {}) {
    let query = supabase
        .from('patient_inquiries')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });

    if (options.status) {
        query = query.eq('status', options.status);
    }

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Get inquiries filtered by preferred language
 */
export async function getInquiriesByLanguage(locationId, language) {
    const { data, error } = await supabase
        .from('patient_inquiries')
        .select('*')
        .eq('location_id', locationId)
        .eq('preferred_language', language)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Create patient inquiry
 */
export async function createPatientInquiry(inquiry) {
    const { data, error } = await supabase
        .from('patient_inquiries')
        .insert({
            org_id: inquiry.orgId,
            location_id: inquiry.locationId,
            first_name: inquiry.firstName,
            last_name: inquiry.lastName,
            email: inquiry.email,
            phone_number: inquiry.phoneNumber,
            insurance_provider: inquiry.insuranceProvider,
            reason_for_visit: inquiry.reasonForVisit,
            preferred_language: inquiry.preferredLanguage || 'en',
            call_source: inquiry.callSource || 'portal_voice',
            call_duration: inquiry.callDuration || 0,
            transcript: inquiry.transcript || [],
            status: 'new',
            email_sent: false
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}

/**
 * Update patient inquiry status
 */
export async function updatePatientInquiryStatus(inquiryId, status) {
    const { data, error } = await supabase
        .from('patient_inquiries')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', inquiryId)
        .select()
        .single();

    if (error) throw error;
    return data;
}

// ============================================
// VOICE FLOW CONFIGS
// ============================================

/**
 * Get voice flow config by location
 */
export async function getVoiceFlowConfig(locationId) {
    const { data, error } = await supabase
        .from('voice_flow_configs')
        .select('*')
        .eq('location_id', locationId)
        .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data;
}

/**
 * Update voice flow config
 */
export async function updateVoiceFlowConfig(locationId, orgId, config) {
    const { data, error } = await supabase
        .from('voice_flow_configs')
        .upsert({
            location_id: locationId,
            org_id: orgId,
            system_instruction: config.systemInstruction,
            voice_name: config.voiceName,
            model: config.model,
            supported_languages: config.supportedLanguages || ['en', 'hi'],
            updated_at: new Date().toISOString()
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}

// ============================================
// SECURITY LOGS
// ============================================

/**
 * Get security logs
 */
export async function getSecurityLogs(options = {}) {
    let query = supabase
        .from('security_logs')
        .select('*')
        .order('created_at', { ascending: false });

    if (options.eventType) {
        query = query.eq('event_type', options.eventType);
    }

    if (options.startDate) {
        query = query.gte('created_at', options.startDate);
    }

    if (options.endDate) {
        query = query.lte('created_at', options.endDate);
    }

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Log security event
 */
export async function logSecurityEvent(event) {
    const { error } = await supabase
        .from('security_logs')
        .insert({
            event_type: event.eventType,
            username: event.username,
            user_id: event.userId,
            org_id: event.orgId,
            location_id: event.locationId,
            ip_address: event.ipAddress,
            user_agent: event.userAgent,
            success: event.success,
            failure_reason: event.failureReason
        });

    if (error) console.error('Failed to log security event:', error);
}

// ============================================
// CALL LOGS
// ============================================

/**
 * Get call logs by location
 */
export async function getCallLogs(locationId, options = {}) {
    let query = supabase
        .from('call_logs')
        .select('*')
        .eq('location_id', locationId)
        .order('created_at', { ascending: false });

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Get call logs for entire org
 */
export async function getCallLogsByOrg(orgId, options = {}) {
    let query = supabase
        .from('call_logs')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

// ============================================
// CHAT LOGS
// ============================================

/**
 * Get chat logs by location
 */
export async function getChatLogs(locationId, options = {}) {
    let query = supabase
        .from('chat_logs')
        .select('*')
        .eq('location_id', locationId)
        .order('created_at', { ascending: false });

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

// ============================================
// EMAIL LOGS
// ============================================

/**
 * Get email logs by location
 */
export async function getEmailLogs(locationId, options = {}) {
    let query = supabase
        .from('email_logs')
        .select('*')
        .eq('location_id', locationId)
        .order('created_at', { ascending: false });

    if (options.limit) {
        query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

// ============================================
// ANALYTICS
// ============================================

/**
 * Get inquiry statistics for a location
 */
export async function getInquiryStats(locationId) {
    const { data: inquiries, error } = await supabase
        .from('patient_inquiries')
        .select('status, created_at')
        .eq('location_id', locationId);

    if (error) throw error;

    const stats = {
        total: inquiries.length,
        new: inquiries.filter(i => i.status === 'new').length,
        contacted: inquiries.filter(i => i.status === 'contacted').length,
        scheduled: inquiries.filter(i => i.status === 'scheduled').length,
        cancelled: inquiries.filter(i => i.status === 'cancelled').length
    };

    return stats;
}

/**
 * Get inquiry statistics for entire org
 */
export async function getInquiryStatsByOrg(orgId) {
    const { data: inquiries, error } = await supabase
        .from('patient_inquiries')
        .select('status, created_at, preferred_language')
        .eq('org_id', orgId);

    if (error) throw error;

    // Count by language
    const byLanguage = {};
    inquiries.forEach(i => {
        const lang = i.preferred_language || 'en';
        byLanguage[lang] = (byLanguage[lang] || 0) + 1;
    });

    return {
        total: inquiries.length,
        new: inquiries.filter(i => i.status === 'new').length,
        contacted: inquiries.filter(i => i.status === 'contacted').length,
        scheduled: inquiries.filter(i => i.status === 'scheduled').length,
        cancelled: inquiries.filter(i => i.status === 'cancelled').length,
        byLanguage,
    };
}

export default {
    getOrganization,
    getLocations,
    getLocation,
    getPatientInquiries,
    getPatientInquiriesByOrg,
    getInquiriesByLanguage,
    createPatientInquiry,
    updatePatientInquiryStatus,
    getVoiceFlowConfig,
    updateVoiceFlowConfig,
    getSecurityLogs,
    logSecurityEvent,
    getCallLogs,
    getCallLogsByOrg,
    getChatLogs,
    getEmailLogs,
    getInquiryStats,
    getInquiryStatsByOrg,
};
