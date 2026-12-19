import { describe, it, expect } from 'vitest';
import { applyLanguages } from './languages';

const script = 'You are MAYA.\n\nFIRST PRIORITY: Ask which language the patient prefers.\n\nROLE: Take messages.';

describe('applyLanguages', () => {
    it('lists only the chosen languages and keeps the rest', () => {
        const out = applyLanguages(script, ['en', 'te', 'hi']);
        expect(out).toContain('patient prefers (English, Hindi or Telugu). Then');
        expect(out).toContain('ROLE: Take messages.');
    });
    it('does not ask when there is one language', () => {
        expect(applyLanguages(script, ['en'])).toContain('FIRST PRIORITY: Speak with the patient in English.');
    });
    it('can be applied repeatedly and keeps the parent wording', () => {
        const child = script.replace('the patient', 'the parent/guardian');
        const out = applyLanguages(applyLanguages(child, ['en']), ['en', 'hi']);
        expect(out.match(/FIRST PRIORITY/g)).toHaveLength(1);
        expect(out).toContain('parent/guardian prefers (English or Hindi)');
    });
    it('adds the line when it was deleted', () => {
        expect(applyLanguages('Custom script', ['en', 'hi'])).toMatch(/^FIRST PRIORITY:.*\n\nCustom script$/);
    });
});
