/**
 * Common US Health Insurance Companies
 * Used by the AI to recognize and correctly spell insurance provider names
 */

export const INSURANCE_COMPANIES = [
    // Major National Carriers
    'Aetna',
    'Anthem',
    'Blue Cross Blue Shield',
    'Cigna',
    'Delta Dental',
    'Guardian',
    'Humana',
    'Kaiser Permanente',
    'MetLife',
    'UnitedHealthcare',

    // Dental-Specific
    'Ameritas',
    'Aspen Dental',
    'Beam Dental',
    'Careington',
    'Dentalplans.com',
    'DentaQuest',
    'Dental Health Alliance',
    'Dental Network of America',
    'Dentegra',
    'Liberty Dental',
    'Moda Health',
    'Premiere Dental',
    'Principal Financial',
    'Renaissance Dental',
    'Spirit Dental',
    'Sun Life',
    'United Concordia',

    // Regional/State Plans
    'Aflac',
    'Ambetter',
    'Amerigroup',
    'Beacon Health',
    'CareFirst',
    'Emblem Health',
    'Florida Blue',
    'HealthFirst',
    'Health Net',
    'Horizon Blue Cross',
    'Independence Blue Cross',
    'Molina Healthcare',
    'Oscar Health',
    'Premera',
    'Regence',
    'TRICARE',
    'WellCare',

    // Other Common
    'Medicare',
    'Medicaid',
    'Self Pay',
    'No Insurance',
    'Cash Pay',
    'Out of Pocket'
];

// Format for AI consumption
export const formatInsuranceListForAI = () => {
    return `KNOWN INSURANCE PROVIDERS (use exact spelling):
${INSURANCE_COMPANIES.join(', ')}`;
};
