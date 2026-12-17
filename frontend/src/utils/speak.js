// Common male Indian voices on Apple, Windows, and Edge. Maya is a "she".
const MALE_VOICES = /\b(rishi|ravi|hemant|prabhat|madhur|male)\b/i;

/** Best voice for a language code: female first, then Indian variants. Null if none. */
export function pickVoice(voices, code) {
    const matches = voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === code);
    const female = matches.filter((v) => !MALE_VOICES.test(v.name || ''));
    const pool = female.length ? female : matches;
    return pool.find((v) => /[-_]IN$/i.test(v.lang)) || pool[0] || null;
}

/** Some voices read "!" and "?" aloud, so use plain pauses instead. */
export function speakable(text) {
    return text.replace(/[!?؟।]+(?=\s)/g, ',').replace(/[!?؟।]+$/, '');
}

// Some browsers load their voice list late
function loadVoices() {
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    if (voices.length) return Promise.resolve(voices);
    return new Promise((resolve) => {
        const done = () => resolve(synth.getVoices());
        synth.addEventListener('voiceschanged', done, { once: true });
        setTimeout(done, 1000);
    });
}

let latest = 0;
let player = null;

function playRecording(code, onStart, onEnd) {
    player = new Audio(`/audio/greetings/${code}.mp3`);
    player.onplaying = onStart;
    player.onended = onEnd;
    return player.play();
}

/**
 * Plays a greeting: the recording in public/audio/greetings if there is one,
 * otherwise the device's own voice for that language.
 * Calls onStatus with 'speaking', then 'idle', or 'unavailable' if it can't play.
 */
export async function speak({ hello, code }, onStatus) {
    stopSpeaking();
    const id = latest;
    const report = (status) => { if (id === latest) onStatus(status); };

    try {
        await playRecording(code, () => report('speaking'), () => report('idle'));
        return;
    } catch {
        if (id !== latest) return;
    }

    if (!window.speechSynthesis) return report('unavailable');
    const voice = pickVoice(await loadVoices(), code);
    if (id !== latest) return;
    if (!voice) return report('unavailable');

    const utterance = new SpeechSynthesisUtterance(speakable(hello));
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onstart = () => report('speaking');
    utterance.onend = () => report('idle');
    utterance.onerror = () => report('unavailable');
    window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
    latest++;
    player?.pause();
    window.speechSynthesis?.cancel();
}
