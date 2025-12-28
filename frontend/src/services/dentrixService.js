/**
 * Dentrix Integration Service
 * 
 * This service provides integration with Dentrix Practice Management Software.
 * Currently a placeholder - requires Dentrix API credentials to activate.
 * 
 * Dentrix API Documentation: https://developer.dentrix.com/
 * 
 * Features:
 * - Patient creation/lookup
 * - Appointment scheduling
 * - Provider availability checking
 * - Insurance verification
 */

// Integration status
let integrationEnabled = false;
let dentrixConfig = null;

export const DentrixService = {
    /**
     * Check if Dentrix integration is enabled
     */
    isEnabled() {
        return integrationEnabled;
    },

    /**
     * Initialize Dentrix integration with API credentials
     * @param {Object} config - Dentrix API configuration
     */
    initialize(config) {
        if (!config.apiKey || !config.practiceId) {
            console.warn('[Dentrix] Missing required configuration');
            return false;
        }

        dentrixConfig = {
            apiKey: config.apiKey,
            practiceId: config.practiceId,
            baseUrl: config.baseUrl || 'https://api.dentrix.com/v1',
            timeout: config.timeout || 30000
        };

        integrationEnabled = true;
        console.log('[Dentrix] Integration initialized for practice:', config.practiceId);
        return true;
    },

    /**
     * Disable Dentrix integration
     */
    disable() {
        integrationEnabled = false;
        dentrixConfig = null;
        console.log('[Dentrix] Integration disabled');
    },

    /**
     * Get current configuration (without sensitive data)
     */
    getConfig() {
        if (!dentrixConfig) return null;
        return {
            practiceId: dentrixConfig.practiceId,
            baseUrl: dentrixConfig.baseUrl,
            isEnabled: integrationEnabled
        };
    },

    /**
     * Search for existing patient in Dentrix
     * @param {Object} searchParams - Patient search parameters
     */
    async searchPatient(searchParams) {
        if (!integrationEnabled) {
            return { success: false, error: 'Dentrix integration not enabled' };
        }

        const { firstName, lastName, phone, email } = searchParams;

        try {
            // Placeholder for actual API call
            const response = await this._apiRequest('GET', '/patients/search', {
                first_name: firstName,
                last_name: lastName,
                phone: phone,
                email: email
            });

            return {
                success: true,
                patients: response.data || [],
                found: response.data?.length > 0
            };
        } catch (error) {
            console.error('[Dentrix] Patient search failed:', error);
            return { success: false, error: error.message };
        }
    },

    /**
     * Create new patient in Dentrix
     * @param {Object} patientData - Patient information
     */
    async createPatient(patientData) {
        if (!integrationEnabled) {
            return { success: false, error: 'Dentrix integration not enabled' };
        }

        try {
            const response = await this._apiRequest('POST', '/patients', {
                first_name: patientData.firstName,
                last_name: patientData.lastName,
                phone_primary: patientData.phoneNumber,
                email: patientData.email,
                insurance_carrier: patientData.insuranceProvider
            });

            return {
                success: true,
                patientId: response.data?.patient_id,
                chartNumber: response.data?.chart_number
            };
        } catch (error) {
            console.error('[Dentrix] Patient creation failed:', error);
            return { success: false, error: error.message };
        }
    },

    /**
     * Get provider availability from Dentrix
     * @param {string} locationId - Office location ID
     * @param {string} date - Date to check (YYYY-MM-DD)
     */
    async getProviderAvailability(locationId, date) {
        if (!integrationEnabled) {
            return { success: false, error: 'Dentrix integration not enabled' };
        }

        try {
            const response = await this._apiRequest('GET', '/schedule/availability', {
                location_id: locationId,
                date: date
            });

            return {
                success: true,
                slots: response.data?.available_slots || [],
                providers: response.data?.providers || []
            };
        } catch (error) {
            console.error('[Dentrix] Availability check failed:', error);
            return { success: false, error: error.message };
        }
    },

    /**
     * Create appointment in Dentrix
     * @param {Object} appointmentData - Appointment details
     */
    async createAppointment(appointmentData) {
        if (!integrationEnabled) {
            return { success: false, error: 'Dentrix integration not enabled' };
        }

        try {
            const response = await this._apiRequest('POST', '/appointments', {
                patient_id: appointmentData.dentrixPatientId,
                location_id: appointmentData.locationId,
                provider_id: appointmentData.providerId,
                start_time: appointmentData.startTime,
                duration_minutes: appointmentData.duration || 30,
                reason: appointmentData.reasonForVisit,
                notes: `Booked via Maya AI Scheduler - ${new Date().toISOString()}`
            });

            return {
                success: true,
                appointmentId: response.data?.appointment_id,
                confirmationNumber: response.data?.confirmation_number
            };
        } catch (error) {
            console.error('[Dentrix] Appointment creation failed:', error);
            return { success: false, error: error.message };
        }
    },

    /**
     * Verify insurance with Dentrix
     * @param {string} insuranceProvider - Insurance company name
     * @param {string} memberId - Insurance member ID
     */
    async verifyInsurance(insuranceProvider, memberId) {
        if (!integrationEnabled) {
            return { success: false, error: 'Dentrix integration not enabled' };
        }

        try {
            const response = await this._apiRequest('POST', '/insurance/verify', {
                carrier_name: insuranceProvider,
                member_id: memberId
            });

            return {
                success: true,
                verified: response.data?.is_active,
                coverage: response.data?.coverage_details
            };
        } catch (error) {
            console.error('[Dentrix] Insurance verification failed:', error);
            return { success: false, error: error.message };
        }
    },

    /**
     * Internal API request handler
     * @private
     */
    async _apiRequest(method, endpoint, params = {}) {
        if (!dentrixConfig) {
            throw new Error('Dentrix not configured');
        }

        const url = new URL(`${dentrixConfig.baseUrl}${endpoint}`);

        const options = {
            method,
            headers: {
                'Authorization': `Bearer ${dentrixConfig.apiKey}`,
                'X-Practice-Id': dentrixConfig.practiceId,
                'Content-Type': 'application/json'
            }
        };

        if (method === 'GET') {
            Object.entries(params).forEach(([key, value]) => {
                if (value) url.searchParams.append(key, value);
            });
        } else {
            options.body = JSON.stringify(params);
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), dentrixConfig.timeout);

        try {
            const response = await fetch(url.toString(), {
                ...options,
                signal: controller.signal
            });

            clearTimeout(timeout);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || `API error: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            clearTimeout(timeout);
            throw error;
        }
    }
};

// Location mapping for Dentrix
export const DENTRIX_LOCATIONS = {
    'Belle Mead Dental': {
        id: 'BELLE_MEAD_001',
        name: 'Belle Mead Dental',
        address: '123 Main St, Belle Mead, NJ'
    },
    'Reddington Dental': {
        id: 'REDDINGTON_001',
        name: 'Reddington Dental',
        address: '456 Oak Ave, Reddington, NJ'
    }
};

export default DentrixService;
