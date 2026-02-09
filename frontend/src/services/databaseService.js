/**
 * Database Service
 * Handles all database operations using Supabase
 */

import { supabase } from './supabaseClient';

// ============================================
// CLINICS
// ============================================

/**
 * Get all clinics
 */
export async function getClinics() {
    const { data, error } = await supabase
        .from('clinics')
        .select('*');

    if (error) throw error;
    return data;
}

/**
 * Get clinic by ID
 */
export async function getClinic(clinicId) {
    const { data, error } = await supabase
        .from('clinics')
        .select('*')
        .eq('id', clinicId)
        .single();

    if (error) throw error;
    return data;
}

// ============================================
// PATIENT INQUIRIES
// ============================================

/**
 * Get patient inquiries by clinic
 */
export async function getPatientInquiries(clinicId, options = {}) {
    let query = supabase
        .from('patient_inquiries')
        .select('*')
        .eq('clinic_id', clinicId)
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
 * Create patient inquiry
 */
export async function createPatientInquiry(inquiry) {
    const { data, error } = await supabase
        .from('patient_inquiries')
        .insert({
            clinic_id: inquiry.clinicId,
            first_name: inquiry.firstName,
            last_name: inquiry.lastName,
            email: inquiry.email,
            phone_number: inquiry.phoneNumber,
            insurance_provider: inquiry.insuranceProvider,
            reason_for_visit: inquiry.reasonForVisit,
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
 * Get voice flow config by clinic
 */
export async function getVoiceFlowConfig(clinicId) {
    const { data, error } = await supabase
        .from('voice_flow_configs')
        .select('*')
        .eq('clinic_id', clinicId)
        .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
    return data;
}

/**
 * Update voice flow config
 */
export async function updateVoiceFlowConfig(clinicId, config) {
    const { data, error } = await supabase
        .from('voice_flow_configs')
        .upsert({
            clinic_id: clinicId,
            system_instruction: config.systemInstruction,
            voice_name: config.voiceName,
            model: config.model,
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
        .order('timestamp', { ascending: false });

    if (options.eventType) {
        query = query.eq('event_type', options.eventType);
    }

    if (options.startDate) {
        query = query.gte('timestamp', options.startDate);
    }

    if (options.endDate) {
        query = query.lte('timestamp', options.endDate);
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
            clinic_id: event.clinicId,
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
 * Get call logs by clinic
 */
export async function getCallLogs(clinicId, options = {}) {
    let query = supabase
        .from('call_logs')
        .select('*')
        .eq('clinic_id', clinicId)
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
 * Get chat logs by clinic
 */
export async function getChatLogs(clinicId, options = {}) {
    let query = supabase
        .from('chat_logs')
        .select('*')
        .eq('clinic_id', clinicId)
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
 * Get email logs by clinic
 */
export async function getEmailLogs(clinicId, options = {}) {
    let query = supabase
        .from('email_logs')
        .select('*')
        .eq('clinic_id', clinicId)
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
 * Get inquiry statistics for clinic
 */
export async function getInquiryStats(clinicId) {
    const { data: inquiries, error } = await supabase
        .from('patient_inquiries')
        .select('status, created_at')
        .eq('clinic_id', clinicId);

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

export default {
    getClinics,
    getClinic,
    getPatientInquiries,
    createPatientInquiry,
    updatePatientInquiryStatus,
    getVoiceFlowConfig,
    updateVoiceFlowConfig,
    getSecurityLogs,
    logSecurityEvent,
    getCallLogs,
    getChatLogs,
    getEmailLogs,
    getInquiryStats
};
