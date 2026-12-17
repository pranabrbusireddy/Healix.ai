import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    Phone,
    PhoneMissed,
    Brain,
    Database,
    Link2,
    Clock,
    Check,
    Plus,
    ArrowRight,
    Menu,
    X,
    Sun,
    Moon,
    MapPin,
    IndianRupee,
    Headphones,
    Volume2,
    Zap
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { scatterPositions } from '../utils/scatter';
import { speak, stopSpeaking } from '../utils/speak';
import FlipCard from './ui/FlipCard';
import FloatingPluses from './ui/FloatingPluses';
import Wordmark from './ui/Wordmark';
import DemoAgent from './DemoAgent';
import './HomePage.css';

// The live demo calls Gemini from the browser, which would expose the API key.
// Keep it local until the backend can hold the key.
const SHOW_MAYA_DEMO = import.meta.env.DEV;

const features = [
    {
        icon: Clock,
        title: '24/7 availability',
        description: 'Maya answers calls around the clock, so no patient inquiry goes unanswered.',
        more: 'You choose how long your phone rings before Maya steps in, so your team always gets the first chance to answer.'
    },
    {
        icon: Brain,
        title: 'Intelligent conversations',
        description: 'Natural voice AI that understands what patients need and responds with empathy.',
        more: 'After each call you can read the full transcript, play the recording, and see a call quality score.'
    },
    {
        icon: Database,
        title: 'Instant data capture',
        description: 'Patient details are collected and stored in your dashboard automatically.',
        more: 'Maya notes the patient\'s name, phone number, and reason for calling, then emails your clinic a summary.'
    },
    {
        icon: Link2,
        title: 'Works with your phone line',
        description: 'Connects to your existing phone system through Twilio.',
        more: 'Forward missed calls to Maya. Patients keep dialing the clinic number they already know.'
    }
];

const languages = [
    { native: 'English', name: 'English', code: 'en', hello: 'Hello! How can I help you?' },
    { native: 'हिन्दी', name: 'Hindi', code: 'hi', hello: 'नमस्ते! मैं आपकी कैसे मदद कर सकती हूँ?' },
    { native: 'தமிழ்', name: 'Tamil', code: 'ta', hello: 'வணக்கம்! நான் உங்களுக்கு எப்படி உதவலாம்?' },
    { native: 'తెలుగు', name: 'Telugu', code: 'te', hello: 'నమస్తే! నేను మీకు ఎలా సహాయం చేయగలను?' },
    { native: 'മലയാളം', name: 'Malayalam', code: 'ml', hello: 'നമസ്കാരം! ഞാൻ നിങ്ങളെ എങ്ങനെ സഹായിക്കണം?' },
    { native: 'اردو', name: 'Urdu', code: 'ur', hello: 'السلام علیکم! میں آپ کی کیسے مدد کر سکتی ہوں؟' },
    { native: 'ಕನ್ನಡ', name: 'Kannada', code: 'kn', hello: 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?' },
    { native: 'বাংলা', name: 'Bengali', code: 'bn', hello: 'নমস্কার! আমি আপনাকে কীভাবে সাহায্য করতে পারি?' },
    { native: 'मराठी', name: 'Marathi', code: 'mr', hello: 'नमस्कार! मी तुम्हाला कशी मदत करू शकते?' },
    { native: 'ગુજરાતી', name: 'Gujarati', code: 'gu', hello: 'નમસ્તે! હું તમને કેવી રીતે મદદ કરી શકું?' },
    { native: 'ਪੰਜਾਬੀ', name: 'Punjabi', code: 'pa', hello: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦੀ ਹਾਂ?' }
];

const indiaCards = [
    {
        icon: IndianRupee,
        title: 'Priced for Indian clinics',
        description: 'Pay in INR, with plans that make sense for a small practice or a 50-location chain.',
        more: 'Pricing follows your call volume. Tell us how busy your phones are and we\'ll quote for that.'
    },
    {
        icon: MapPin,
        title: 'Built for Tier 2 and Tier 3 cities',
        description: 'Maya handles the way patients in Coimbatore, Indore, or Vizag actually speak: mixing languages, using local terms, and switching mid-sentence.',
        more: 'Callers pick from 11 languages at the start, and you see which one they used next to their inquiry.'
    },
    {
        icon: Headphones,
        title: 'India-based support',
        description: 'Get help from a team that knows your workflow and your time zone. No explaining what a polyclinic is.',
        more: 'Ask us about setup, changing what Maya says, or finding your way around the dashboard.'
    },
    {
        icon: Phone,
        title: 'Indian telecom integration',
        description: 'Handles Indian caller ID formats, regional area codes, and STD codes.',
        more: 'Each clinic location can have its own number, so every inquiry lands with the right branch.'
    },
    {
        icon: Zap,
        title: 'Easy for your staff',
        description: 'A simple dashboard, WhatsApp-style notifications, and setup in under an hour.',
        more: 'Send a follow-up message or a prescription PDF to a patient on WhatsApp, right from the dashboard.'
    }
];

const marqueeItems = [
    'Voice AI',
    'Patient intake',
    'Prescriptions',
    'WhatsApp follow-ups',
    'Call analytics',
    'Email notifications',
    'Real-time dashboard',
    'Missed call recovery'
];

const steps = [
    {
        title: 'Connect your phone line',
        description: 'Link Maya to your clinic\'s Twilio number with a simple setup wizard.'
    },
    {
        title: 'Maya answers missed calls',
        description: 'After 5 rings, Maya picks up, greets the patient, and helps them.'
    },
    {
        title: 'Review patient details',
        description: 'Everything Maya collects is waiting in your secure dashboard.'
    }
];

// FAQ data
const faqItems = [
    {
        question: 'What is Healix.ai?',
        answer: 'Healix.ai is an intelligent voice assistant platform designed for clinics across all medical specialties. It answers missed calls, collects patient information, and ensures no inquiry goes unanswered.'
    },
    {
        question: 'How does the voice agent work?',
        answer: 'When a patient calls and your staff can\'t answer within 5 rings, Maya automatically picks up. It greets the patient naturally, asks relevant questions, and stores their information securely.'
    },
    {
        question: 'Is my patient data secure?',
        answer: 'Patient details are stored in a secure database. Each clinic sees only its own records, and staff need to sign in to view them.'
    },
    {
        question: 'Which languages does Maya support?',
        answer: 'Maya supports 11 languages: English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, and Punjabi. At the start of each call, Maya asks the patient which language they prefer and conducts the entire conversation in that language.'
    },
    {
        question: 'Which clinics can use Healix.ai?',
        answer: 'Healix.ai is designed for clinics of all sizes and specialties across India — dental, dermatology, ophthalmology, orthopedics, pediatrics, gynecology, ENT, general practice, cardiology, and more. Whether you\'re a solo practitioner or a multi-location clinic, Healix.ai scales to meet your needs.'
    },
    {
        question: 'How long does setup take?',
        answer: 'Most clinics are up and running within an hour. Our setup wizard guides you through connecting your Twilio number and customizing your voice agent.'
    },
    {
        question: 'What phone systems are supported?',
        answer: 'Maya works with any phone system that can forward calls to a Twilio number. This includes traditional landlines, VoIP systems, and mobile phones.'
    },
    {
        question: 'Can I customize the responses?',
        answer: 'Yes! You can customize Maya\'s greeting, the questions asked, and the overall conversation flow through your admin dashboard.'
    },
    {
        question: 'What does Healix.ai cost?',
        answer: 'We offer flexible pricing based on your clinic\'s call volume. Contact us for a personalized quote that fits your practice needs.'
    }
];

const navLinks = [
    { label: 'Why Healix', href: '#why-maya' },
    { label: 'Languages', href: '#languages' },
    { label: 'For India', href: '#built-for-india' },
    { label: 'How it works', href: '#how-it-works' },
    ...(SHOW_MAYA_DEMO ? [{ label: 'Try Maya', href: '#try-maya' }] : []),
    { label: 'FAQ', href: '#faq' }
];

/** Illustrative call shown in the hero. */
function ExampleCall() {
    return (
        <figure className="hx-call">
            <div className="hx-call-top">
                <span className="hx-call-icon"><PhoneMissed size={18} /></span>
                <div>
                    <p className="hx-call-title">Missed call, 8:42 PM</p>
                    <p className="hx-call-sub">Maya picked up after 5 rings</p>
                </div>
                <span className="hx-wave" aria-hidden="true">
                    {[10, 20, 14, 26, 16, 22, 9].map((h, i) => (
                        <i key={i} style={{ height: h, animationDelay: `${i * -0.17}s` }} />
                    ))}
                </span>
            </div>

            <div className="hx-call-lines">
                <div className="hx-line hx-line-maya">
                    <p lang="hi">नमस्ते! मैं आपकी कैसे मदद कर सकती हूँ?</p>
                    <span>Hello! How can I help you?</span>
                </div>
                <div className="hx-line hx-line-patient">
                    <p lang="hi">घुटने में दर्द है, कल डॉक्टर से मिलना है।</p>
                    <span>My knee hurts. I want to see the doctor tomorrow.</span>
                </div>
            </div>

            <dl className="hx-captured">
                <div><dt>Reason</dt><dd>Knee pain</dd></div>
                <div><dt>Preferred day</dt><dd>Tomorrow</dd></div>
                <div><dt>Language</dt><dd>Hindi</dd></div>
            </dl>
            <p className="hx-call-done"><Check size={16} /> Saved to your dashboard</p>
            <figcaption>Example call</figcaption>
        </figure>
    );
}

export default function HomePage() {
    const { themeName, toggleTheme } = useTheme();
    const [menuOpen, setMenuOpen] = useState(false);
    const [openFaq, setOpenFaq] = useState(0);
    const [scrolled, setScrolled] = useState(false);
    const [activeLang, setActiveLang] = useState(languages[1]);
    const [voiceStatus, setVoiceStatus] = useState('idle');
    const [pluses, setPluses] = useState(() => ({ positions: scatterPositions(), turns: 0 }));

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 24);
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => stopSpeaking, []);

    const greetIn = (lang) => {
        setActiveLang(lang);
        setVoiceStatus('idle');
        speak(lang, setVoiceStatus);
    };

    // Any click on the page rearranges the plus signs
    const rearrangePluses = () => {
        setPluses((prev) => ({ positions: scatterPositions(), turns: prev.turns + 1 }));
    };

    const isDark = themeName === 'dark';
    const closeMenu = () => setMenuOpen(false);
    const themeLabel = `Switch to ${isDark ? 'light' : 'dark'} mode`;

    return (
        <div className="hx-page" onClick={rearrangePluses}>
            <FloatingPluses positions={pluses.positions} turns={pluses.turns} />

            <header className={`hx-nav ${scrolled || menuOpen ? 'hx-nav-solid' : ''}`}>
                <div className="hx-wrap hx-nav-row">
                    <Link to="/" className="hx-logo"><Wordmark accent="var(--hx-accent)" /></Link>

                    <nav className="hx-nav-links" aria-label="Main">
                        {navLinks.map((link) => (
                            <a key={link.href} href={link.href}>{link.label}</a>
                        ))}
                    </nav>

                    <div className="hx-nav-actions">
                        <button type="button" onClick={toggleTheme} className="hx-icon-btn" title={themeLabel} aria-label={themeLabel}>
                            {isDark ? <Sun size={18} /> : <Moon size={18} />}
                        </button>
                        <Link to="/auth?mode=signin" className="hx-signin">Sign in</Link>
                        <Link to="/auth?mode=signup" className="hx-btn hx-btn-small">Sign up</Link>
                        <button
                            type="button"
                            className="hx-icon-btn hx-menu-btn"
                            onClick={() => setMenuOpen(!menuOpen)}
                            aria-expanded={menuOpen}
                            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                        >
                            {menuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>
                </div>

                {menuOpen && (
                    <nav className="hx-wrap hx-mobile-nav" aria-label="Mobile">
                        {navLinks.map((link) => (
                            <a key={link.href} href={link.href} onClick={closeMenu}>{link.label}</a>
                        ))}
                        <div className="hx-mobile-auth">
                            <Link to="/auth?mode=signin" className="hx-btn hx-btn-quiet">Sign in</Link>
                            <Link to="/auth?mode=signup" className="hx-btn">Sign up</Link>
                        </div>
                    </nav>
                )}
            </header>

            <main>
                <section className="hx-wrap hx-hero">
                    <div>
                        <h1>Never miss a patient call again</h1>
                        <p className="hx-lede">
                            Maya is your clinic&apos;s 24/7 voice assistant. She answers missed calls,
                            speaks your patients&apos; language, and saves every inquiry for you.
                        </p>
                        <div className="hx-hero-actions">
                            <Link to="/auth?mode=signup" className="hx-btn">Get started <ArrowRight size={18} /></Link>
                            {SHOW_MAYA_DEMO
                                ? <a href="#try-maya" className="hx-btn hx-btn-quiet">Talk to Maya</a>
                                : <a href="#languages" className="hx-btn hx-btn-quiet">Hear Maya</a>}
                        </div>
                    </div>
                    <ExampleCall />
                </section>

                <div className="hx-marquee" aria-label="What Healix covers">
                    {[false, true].map((copy) => (
                        <ul key={String(copy)} aria-hidden={copy}>
                            {marqueeItems.map((item) => <li key={item}><Plus size={16} strokeWidth={3} /> {item}</li>)}
                        </ul>
                    ))}
                </div>

                <section id="why-maya" className="hx-wrap hx-section hx-split">
                    <div className="hx-split-head">
                        <h2>A front desk that never closes</h2>
                        <p>Maya covers the calls your team can&apos;t get to, for any kind of clinic. Click a card to see more.</p>
                    </div>
                    <div className="hx-feature-grid">
                        {features.map((feature) => <FlipCard key={feature.title} {...feature} />)}
                    </div>
                </section>

                <section id="languages" className="hx-languages">
                    <div className="hx-wrap">
                        <h2>Maya speaks your patients&apos; language</h2>
                        <p>She asks each caller which language they prefer, then holds the whole conversation in it. Pick one to hear the greeting.</p>
                        <blockquote key={activeLang.code} className="hx-greeting" aria-live="polite">
                            <span lang={activeLang.code} dir={activeLang.code === 'ur' ? 'rtl' : 'ltr'}>{activeLang.hello}</span>
                            <button
                                type="button"
                                className={voiceStatus === 'speaking' ? 'hx-speaking' : ''}
                                onClick={() => greetIn(activeLang)}
                                aria-label={`Play the ${activeLang.name} greeting`}
                            >
                                <Volume2 size={22} />
                            </button>
                        </blockquote>
                        {voiceStatus === 'unavailable' && (
                            <p className="hx-voice-note" role="status">
                                The {activeLang.name} greeting can&apos;t be played on this device yet.
                            </p>
                        )}
                        <ul>
                            {languages.map((lang) => (
                                <li key={lang.code}>
                                    <button
                                        type="button"
                                        aria-pressed={activeLang.code === lang.code}
                                        onClick={() => greetIn(lang)}
                                    >
                                        <span lang={lang.code}>{lang.native}</span>
                                        <small>{lang.name}</small>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="built-for-india" className="hx-wrap hx-section">
                    <div className="hx-head">
                        <h2>Made in India, for Indian clinics</h2>
                        <p>Built from the ground up around the problems clinics here deal with every day.</p>
                    </div>
                    <div className="hx-cards">
                        {indiaCards.map((card) => <FlipCard key={card.title} {...card} />)}
                    </div>
                </section>

                <section id="how-it-works" className="hx-wrap hx-section hx-section-tight">
                    <div className="hx-head">
                        <h2>Up and running in three steps</h2>
                    </div>
                    <ol className="hx-steps">
                        {steps.map((step, index) => (
                            <li key={step.title}>
                                <span className="hx-step-number">{index + 1}</span>
                                <h3>{step.title}</h3>
                                <p>{step.description}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                {SHOW_MAYA_DEMO && (
                <section id="try-maya" className="hx-wrap hx-section">
                    <div className="hx-demo">
                        <div>
                            <h2>Talk to Maya right now</h2>
                            <p>
                                Click the microphone and ask about features, languages, or how
                                Maya could help your clinic. Your browser will ask to use your microphone.
                            </p>
                        </div>
                        <DemoAgent />
                    </div>
                </section>
                )}

                <section id="faq" className="hx-wrap hx-section hx-section-tight hx-split">
                    <div className="hx-split-head">
                        <h2>Your questions, answered</h2>
                    </div>
                    <div className="hx-faq">
                        {faqItems.map((item, index) => {
                            const open = openFaq === index;
                            return (
                                <div key={item.question} className={open ? 'hx-faq-open' : ''}>
                                    <h3>
                                        <button
                                            type="button"
                                            aria-expanded={open}
                                            aria-controls={`faq-${index}`}
                                            onClick={() => setOpenFaq(open ? null : index)}
                                        >
                                            {item.question}
                                            <Plus size={20} />
                                        </button>
                                    </h3>
                                    <p id={`faq-${index}`} hidden={!open}>{item.answer}</p>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </main>

            <footer className="hx-footer">
                <div className="hx-wrap">
                    <div className="hx-footer-cta">
                        <h2>Let Maya take the next missed call</h2>
                        <Link to="/auth?mode=signup" className="hx-btn">Get started <ArrowRight size={18} /></Link>
                    </div>
                    <div className="hx-footer-row">
                        <div>
                            <Link to="/" className="hx-logo"><Wordmark accent="var(--hx-marigold)" /></Link>
                            <p>AI voice assistant for clinics.</p>
                        </div>
                        <nav aria-label="Footer">
                            {navLinks.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
                            <Link to="/auth?mode=signin">Sign in</Link>
                        </nav>
                    </div>
                    <p className="hx-copyright">© {new Date().getFullYear()} Healix.ai. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
