import { describe, it, expect } from 'vitest';
import { pickVoice, speakable } from './speak';

describe('pickVoice', () => {
    const voices = [{ lang: 'en-US' }, { lang: 'en-IN' }, { lang: 'ta_IN' }, { lang: 'ur-PK' }];

    it('prefers the Indian variant', () => {
        expect(pickVoice(voices, 'en').lang).toBe('en-IN');
    });
    it('accepts underscore codes and other regions', () => {
        expect(pickVoice(voices, 'ta').lang).toBe('ta_IN');
        expect(pickVoice(voices, 'ur').lang).toBe('ur-PK');
    });
    it('avoids male voices when there is another choice', () => {
        const english = [{ name: 'Samantha', lang: 'en-US' }, { name: 'Rishi', lang: 'en-IN' }];
        expect(pickVoice(english, 'en').name).toBe('Samantha');
        expect(pickVoice([english[1]], 'en').name).toBe('Rishi');
    });
    it('returns null when there is no voice', () => {
        expect(pickVoice(voices, 'pa')).toBeNull();
    });
});

describe('speakable', () => {
    it('drops marks that voices read aloud', () => {
        expect(speakable('Hello! How can I help you?')).toBe('Hello, How can I help you');
        expect(speakable('السلام علیکم! مدد؟')).toBe('السلام علیکم, مدد');
    });
});
