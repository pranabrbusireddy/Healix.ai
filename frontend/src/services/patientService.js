/**
 * Patient Service
 * Handles patient data operations using Supabase
 *
 * Note: This service is maintained for backward compatibility.
 * For new code, prefer using inquiryService.js for patient inquiries.
 */

import { supabase } from './supabaseClient';

export const PatientService = {
    /**
     * Get all patients (patient inquiries) for a clinic
     * @param {string} clinicId - Clinic identifier (optional, required for clinic admins)
     */
    async getAllPatients(clinicId = null) {
        try {
            let query = supabase
                .from('patient_inquiries')
                .select('*')
                .order('created_at', { ascending: false });

            if (clinicId) {
                query = query.eq('clinic_id', clinicId);
            }

            const { data, error } = await query;

            if (error) throw error;

            // Map to legacy format
            return data.map(patient => ({
                id: patient.id,
                firstName: patient.first_name,
                lastName: patient.last_name,
                email: patient.email,
                phoneNumber: patient.phone_number,
                insuranceProvider: patient.insurance_provider,
                reasonForVisit: patient.reason_for_visit,
                status: patient.status,
                clinicId: patient.clinic_id,
                timestamp: patient.created_at,
                ...patient
            }));
        } catch (error) {
            console.error("Supabase Error: Failed to fetch patients", error);
            return [];
        }
    },

    /**
     * Create a new patient inquiry
     * @param {Object} patient - Patient data
     * @param {string} clinicId - Clinic identifier
     */
    async createPatient(patient, clinicId) {
        try {
            const patientData = {
                first_name: patient.firstName,
                last_name: patient.lastName,
                email: patient.email,
                phone_number: patient.phoneNumber,
                insurance_provider: patient.insuranceProvider || 'Not provided',
                reason_for_visit: patient.reasonForVisit,
                clinic_id: clinicId,
                status: 'new',
                call_source: patient.callSource || 'portal_voice',
                call_duration: patient.callDuration || 0,
                transcript: patient.transcript || []
            };

            const { data, error } = await supabase
                .from('patient_inquiries')
                .insert(patientData)
                .select()
                .single();

            if (error) throw error;

            console.log(`[Supabase] New patient created with ID: ${data.id}`);

            return {
                id: data.id,
                ...patient
            };
        } catch (error) {
            console.error("Supabase Error: Failed to save patient", error);
            throw new Error("Could not save patient data to Supabase");
        }
    },

    /**
     * Update patient status
     * @param {string} id - Patient inquiry ID
     * @param {string} status - New status
     */
    async updatePatientStatus(id, status) {
        try {
            const { error } = await supabase
                .from('patient_inquiries')
                .update({
                    status,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            if (error) throw error;

            console.log(`[Supabase] Patient ${id} status updated to: ${status}`);
        } catch (error) {
            console.error("Supabase Error: Failed to update patient status", error);
            throw new Error("Could not update patient status");
        }
    }
};

export default PatientService;
