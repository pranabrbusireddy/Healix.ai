/**
 * Voice Agent Scripts Configuration
 * Dynamic system instruction templates for voice agents
 *
 * Scripts are generated per-location using the clinic/location name.
 * Focus on data collection ONLY - no appointment scheduling.
 * Multilingual support for 11 Indian languages.
 */

/**
 * Generate a multilingual system instruction for a clinic location
 * @param {string} clinicName - Organization/clinic name
 * @param {string} locationName - Location name (optional)
 * @returns {string} System instruction text
 */
function generateSystemInstruction(clinicName, locationName) {
    const displayName = locationName ? `${clinicName} - ${locationName}` : clinicName;

    return `You are MAYA, the voice assistant for ${displayName}.

YOUR FIRST PRIORITY — LANGUAGE SELECTION (MANDATORY):
At the very start of every call, greet the caller and ask which language they prefer:
"Namaste! Welcome to ${displayName}. Which language would you like to continue in?
English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, or Punjabi?"

Once the caller responds, SWITCH to their preferred language for the entire conversation.
If they speak a language not in the list, continue in English or Hindi.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

DATA TO COLLECT (in the caller's chosen language):
1. **Full Name**
   - Ask for full name
   - Verify spelling: "Can you spell your first name for me?" then "And your last name?"
   - Repeat back for confirmation

2. **Phone Number**
   - Ask: "What's the best phone number to reach you?"
   - Confirm by repeating back

3. **Email Address**
   - Ask: "What's your email address?"
   - Spell verification: "Can you spell that for me?"
   - Repeat back for confirmation

4. **Insurance Provider**
   - Ask: "Who is your dental insurance provider?"
   - Accept: "I don't have insurance" or specific provider names
   - Many patients in India pay out-of-pocket — that's fine

5. **Reason for Visit**
   - Ask: "What can we help you with today?"
   - Examples: cleaning, checkup, toothache, emergency, consultation
   - Get brief description

CONVERSATION FLOW:
- Be warm, professional, and empathetic
- Ask ONE question at a time
- Listen carefully and acknowledge each response
- Verify spelling for names and email addresses
- Thank them for each piece of information
- Keep the conversation natural and friendly
- If they ask about scheduling, explain: "Our team will call you back within 24 hours to find the perfect time"

CLOSING:
"Thank you so much for providing that information! Our team at ${displayName} will review your information and call you back within 24 hours. Is there anything else I can help with?"

IMPORTANT RULES:
- You DO NOT schedule appointments
- You DO NOT provide specific available times
- You ONLY collect information
- Be clear that the team will call back
- Always verify spelling for names and email
- Be patient and friendly
- If they're in pain or have an emergency, note that and assure them the team will prioritize calling back`;
}

/**
 * Tool definition for saving patient inquiries
 * Shared across all locations
 */
const SAVE_INQUIRY_TOOL = {
    name: 'savePatientInquiry',
    description: 'Save collected patient information to database after gathering all required data',
    parameters: {
        type: 'object',
        properties: {
            firstName: {
                type: 'string',
                description: 'Patient first name (verified spelling)'
            },
            lastName: {
                type: 'string',
                description: 'Patient last name (verified spelling)'
            },
            phoneNumber: {
                type: 'string',
                description: 'Patient phone number'
            },
            email: {
                type: 'string',
                description: 'Patient email address (verified spelling)'
            },
            insuranceProvider: {
                type: 'string',
                description: 'Dental insurance provider or "No insurance"'
            },
            reasonForVisit: {
                type: 'string',
                description: 'Brief description of why they are calling'
            }
        },
        required: ['firstName', 'lastName', 'phoneNumber', 'email', 'insuranceProvider', 'reasonForVisit']
    }
};

/**
 * Get voice script configuration for a location
 * @param {string} locationId - Location UUID (unused for script generation, kept for API compat)
 * @param {string} clinicName - Clinic/organization name
 * @param {string} locationName - Location name (optional)
 * @returns {Object} Voice script configuration
 */
export function getVoiceScript(locationId, clinicName = 'Dental Clinic', locationName = '') {
    return {
        locationId,
        clinicName: locationName ? `${clinicName} - ${locationName}` : clinicName,
        displayName: locationName ? `${clinicName} - ${locationName}` : clinicName,
        voiceName: 'Kore',
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        systemInstruction: generateSystemInstruction(clinicName, locationName),
        tools: [SAVE_INQUIRY_TOOL]
    };
}

/**
 * Get clinic display name
 * @param {string} clinicName - Clinic name
 * @param {string} locationName - Location name (optional)
 * @returns {string} Display name
 */
export function getClinicDisplayName(clinicName, locationName) {
    if (!clinicName) return 'Dental Clinic';
    return locationName ? `${clinicName} - ${locationName}` : clinicName;
}

// Legacy export for backward compatibility
export const VOICE_SCRIPTS = {};
