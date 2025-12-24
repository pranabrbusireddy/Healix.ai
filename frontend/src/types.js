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
 * @property {string} timestamp
 * @property {'new' | 'reviewed' | 'emailed'} status
 */

export const AppView = {
  HOME: 'HOME',
  VOICE_AGENT: 'VOICE_AGENT',
  CHAT_BOT: 'CHAT_BOT',
  STAFF_PORTAL: 'STAFF_PORTAL',
};

/**
 * @typedef {Object} ChatMessage
 * @property {'user' | 'model'} role
 * @property {string} text
 */

