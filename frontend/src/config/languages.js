/** Languages Maya can speak. Codes must match the list in backend/routes/onboarding_routes.py. */
export const LANGUAGES = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'Hindi' },
    { code: 'ta', label: 'Tamil' },
    { code: 'te', label: 'Telugu' },
    { code: 'ml', label: 'Malayalam' },
    { code: 'ur', label: 'Urdu' },
    { code: 'kn', label: 'Kannada' },
    { code: 'bn', label: 'Bengali' },
    { code: 'mr', label: 'Marathi' },
    { code: 'gu', label: 'Gujarati' },
    { code: 'pa', label: 'Punjabi' },
];

export const languageNames = (codes) =>
    LANGUAGES.filter(l => codes.includes(l.code)).map(l => l.label);

/**
 * Put the chosen languages into Maya's script. Every specialty template has one
 * "FIRST PRIORITY" line about language; only that line is replaced, so edits
 * made elsewhere in the script are kept.
 */
export function applyLanguages(script, codes) {
    const names = languageNames(codes);
    const person = /^FIRST PRIORITY:.*parent\/guardian/m.test(script) ? 'parent/guardian' : 'patient';
    const line = names.length === 1
        ? `FIRST PRIORITY: Speak with the ${person} in ${names[0]}.`
        : `FIRST PRIORITY: Ask which language the ${person} prefers (${names.slice(0, -1).join(', ')} or ${names.at(-1)}). Then continue in that language.`;

    return /^FIRST PRIORITY:.*$/m.test(script)
        ? script.replace(/^FIRST PRIORITY:.*$/m, () => line)
        : `${line}\n\n${script}`;
}
