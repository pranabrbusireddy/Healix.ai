/**
 * @typedef {Object} PatientData
 * @property {string} id
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} phoneNumber
 * @property {string} location
 * @property {string} insuranceProvider
 * @property {string} reasonForCall
 * @property {string} [appointmentTime] - Scheduled appointment time
 * @property {string} [appointmentDate] - Scheduled appointment date
 * @property {string} timestamp
 * @property {'new' | 'reviewed' | 'emailed' | 'scheduled' | 'confirmed'} status
 */

export const AppView = {
  HOME: 'HOME',
  VOICE_AGENT: 'VOICE_AGENT',
  CHAT_BOT: 'CHAT_BOT',
  STAFF_PORTAL: 'STAFF_PORTAL',
  ADMIN_DASHBOARD: 'ADMIN_DASHBOARD',
  PRICING: 'PRICING',
  CREDITS: 'CREDITS',
};

/**
 * @typedef {Object} ChatMessage
 * @property {'user' | 'model'} role
 * @property {string} text
 */

