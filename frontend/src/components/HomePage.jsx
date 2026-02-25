import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    Phone,
    Brain,
    Database,
    Link2,
    Shield,
    Clock,
    MessageSquare,
    BarChart3,
    ChevronRight,
    ChevronLeft,
    Plus,
    Minus,
    ArrowUpRight,
    Star,
    Menu,
    X,
    Sun,
    Moon,
    MapPin,
    IndianRupee,
    Languages,
    Headphones,
    Globe,
    Zap
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import DemoAgent from './DemoAgent';
import './HomePage.css';

// Feature data
const features = [
    {
        icon: Clock,
        title: '24/7 Availability',
        description: 'Maya answers calls around the clock, ensuring no patient inquiry goes unanswered.'
    },
    {
        icon: Brain,
        title: 'Intelligent Conversations',
        description: 'Natural voice AI that understands patient needs with empathy and precision.'
    },
    {
        icon: Database,
        title: 'Instant Data Capture',
        description: 'Patient information collected and stored automatically in your dashboard.'
    },
    {
        icon: Link2,
        title: 'Seamless Integration',
        description: 'Works with your existing phone system via Twilio integration.'
    }
];

// Marquee items
const marqueeItems = [
    'Voice AI',
    'Patient Intake',
    'Call Analytics',
    'Email Notifications',
    'Data Secure',
    '11 Indian Languages',
    'Real-time Dashboard',
    'Missed Call Recovery'
];

// How it works steps
const steps = [
    {
        number: '1',
        title: 'Connect Your Phone Line',
        description: 'Link Maya to your clinic\'s Twilio number in minutes with our simple setup wizard.'
    },
    {
        number: '2',
        title: 'Maya Answers Missed Calls',
        description: 'After 5 rings, our AI voice agent takes over to greet and assist your patients.'
    },
    {
        number: '3',
        title: 'Review Patient Data',
        description: 'Access all collected information in your secure admin dashboard instantly.'
    }
];

// Testimonials
const testimonials = [
    {
        quote: "Maya handles calls in Hindi and English seamlessly. We're capturing 40% more patient inquiries from missed calls.",
        name: 'Dr. Priya Mehta',
        role: 'Owner, Mehta Dental Clinic, Mumbai',
        avatar: '👩‍⚕️'
    },
    {
        quote: "Our patients in Chennai love that Maya speaks Tamil. The voice agent sounds incredibly natural.",
        name: 'Dr. Karthik Rajan',
        role: 'Practice Manager, Rajan Family Dentistry',
        avatar: '👨‍💼'
    },
    {
        quote: "Setup took less than an hour and we saw results on day one. Best investment for our practice across 3 locations.",
        name: 'Dr. Ananya Sharma',
        role: 'Orthodontist, Sharma Dental Care, Delhi',
        avatar: '👩‍⚕️'
    }
];

// FAQ data
const faqItems = [
    {
        question: 'What is Healix.ai?',
        answer: 'Healix.ai is an intelligent voice assistant platform designed specifically for dental clinics. It answers missed calls, collects patient information, and ensures no inquiry goes unanswered.'
    },
    {
        question: 'How does the voice agent work?',
        answer: 'When a patient calls and your staff can\'t answer within 5 rings, Maya automatically picks up. It greets the patient naturally, asks relevant questions, and stores their information securely.'
    },
    {
        question: 'Is my patient data secure?',
        answer: 'Absolutely. We use enterprise-grade encryption and are fully HIPAA compliant. Your patient data is stored securely and only accessible by authorized staff.'
    },
    {
        question: 'Which languages does Maya support?',
        answer: 'Maya supports 11 languages: English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, and Punjabi. At the start of each call, Maya asks the patient which language they prefer and conducts the entire conversation in that language.'
    },
    {
        question: 'Which clinics can use Healix.ai?',
        answer: 'Healix.ai is designed for dental practices of all sizes across India. Whether you\'re a solo practitioner or a multi-location clinic, Healix.ai scales to meet your needs.'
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

// Navigation links
const navLinks = [
    { label: 'Why Healix.ai?', href: '#why-maya' },
    { label: 'Languages', href: '#languages' },
    { label: 'Why India?', href: '#built-for-india' },
    { label: 'Features', href: '#features' },
    { label: 'How it Works', href: '#how-it-works' },
    { label: 'Try Maya', href: '#try-maya' },
    { label: 'FAQ', href: '#faq' }
];

export default function HomePage() {
    const { theme, themeName, toggleTheme } = useTheme();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [currentTestimonial, setCurrentTestimonial] = useState(0);
    const [openFaq, setOpenFaq] = useState(null);
    const [scrolled, setScrolled] = useState(false);
    const [scrollY, setScrollY] = useState(0);

    // Particle positions state
    const [particlePositions, setParticlePositions] = useState([
        { left: 12, top: 18 },
        { left: 78, top: 25 },
        { left: 45, top: 65 },
        { left: 85, top: 72 },
        { left: 20, top: 85 }
    ]);

    // Handle scroll for navbar and parallax effect
    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 50);
            setScrollY(window.scrollY);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Rearrange particles on click
    const handlePageClick = () => {
        const newPositions = particlePositions.map(() => ({
            left: Math.random() * 90 + 5,  // 5% to 95%
            top: Math.random() * 85 + 10   // 10% to 95%
        }));
        setParticlePositions(newPositions);
    };

    const nextTestimonial = () => {
        setCurrentTestimonial((prev) => (prev + 1) % testimonials.length);
    };

    const prevTestimonial = () => {
        setCurrentTestimonial((prev) => (prev - 1 + testimonials.length) % testimonials.length);
    };

    const toggleFaq = (index) => {
        setOpenFaq(openFaq === index ? null : index);
    };

    return (
        <div className="home-page" style={{ background: theme.bgPrimary, color: theme.textPrimary }} onClick={handlePageClick}>
            {/* Ambient glow effects */}
            <div className="ambient-glow ambient-glow-top-left" />
            <div className="ambient-glow ambient-glow-bottom-right" />

            {/* Medical plus signs with parallax scrolling and dynamic positions */}
            <div className="floating-particles">
                {particlePositions.map((pos, index) => (
                    <div
                        key={index}
                        className={`particle plus-${index + 1}`}
                        style={{
                            transform: `translateY(${scrollY * (0.2 + index * 0.05)}px)`,
                            left: `${pos.left}%`,
                            top: `${pos.top}%`
                        }}
                    >
                        ➕
                    </div>
                ))}
            </div>

            {/* Navigation */}
            <nav className={`navbar ${scrolled ? 'navbar-scrolled' : ''}`} style={{
                backgroundColor: `${themeName === 'dark' ? 'rgba(0, 0, 0, 0.8)' : 'rgba(255, 255, 255, 0.8)'}`,
                borderBottom: `1px solid ${theme.border}`
            }}>
                <div className="navbar-container">
                    <Link to="/" className="navbar-logo" style={{ color: theme.textPrimary }}>
                        Healix<span className="logo-dot">.ai</span>
                    </Link>

                    {/* Desktop Nav */}
                    <div className="navbar-links">
                        {navLinks.map((link) => (
                            <a key={link.href} href={link.href} className="nav-link" style={{ color: theme.textSecondary }}>
                                {link.label}
                            </a>
                        ))}
                    </div>

                    {/* Theme Toggle Button */}
                    <button
                        onClick={toggleTheme}
                        className="theme-toggle-btn"
                        title={`Switch to ${themeName === 'dark' ? 'light' : 'dark'} mode`}
                    >
                        {themeName === 'dark' ? (
                            <Sun size={20} />
                        ) : (
                            <Moon size={20} />
                        )}
                    </button>

                    <div className="navbar-auth-buttons">
                        <Link to="/auth?mode=signin" className="navbar-signin">
                            Sign In
                        </Link>
                        <Link to="/auth?mode=signup" className="cta-button navbar-cta">
                            Sign Up
                        </Link>
                    </div>

                    {/* Mobile menu button */}
                    <button
                        className="mobile-menu-btn"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    >
                        {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>

                {/* Mobile Nav */}
                {mobileMenuOpen && (
                    <div className="mobile-nav" style={{
                        backgroundColor: themeName === 'dark' ? 'rgba(0, 0, 0, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                        borderTop: `1px solid ${theme.border}`
                    }}>
                        {navLinks.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                className="mobile-nav-link"
                                style={{ color: theme.textSecondary }}
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                {link.label}
                            </a>
                        ))}

                        {/* Mobile Theme Toggle */}
                        <button
                            onClick={toggleTheme}
                            className="theme-toggle-btn mobile-theme-toggle"
                            style={{
                                backgroundColor: `${theme.accentPrimary}15`,
                                color: theme.accentPrimary,
                                borderColor: `${theme.accentPrimary}30`
                            }}
                        >
                            {themeName === 'dark' ? (
                                <>
                                    <Sun size={20} />
                                    <span>Light Mode</span>
                                </>
                            ) : (
                                <>
                                    <Moon size={20} />
                                    <span>Dark Mode</span>
                                </>
                            )}
                        </button>

                        <Link
                            to="/auth?mode=signin"
                            className="mobile-signin-link"
                            onClick={() => setMobileMenuOpen(false)}
                        >
                            Sign In
                        </Link>
                        <Link
                            to="/auth?mode=signup"
                            className="cta-button mobile-cta"
                            onClick={() => setMobileMenuOpen(false)}
                        >
                            Sign Up
                        </Link>
                    </div>
                )}
            </nav>

            {/* Hero Section */}
            <section className="hero-section">
                <div className="hero-content">
                    <h1 className="hero-title">
                        Never Miss A Patient<br />Call Again
                    </h1>
                    <p className="hero-subtitle">
                        Maya AI is your 24/7 voice assistant that answers missed calls,
                        collects patient information, and helps your clinic never lose
                        another opportunity.
                    </p>
                    <Link to="/auth" className="cta-button hero-cta">
                        Get Started Now <ArrowUpRight size={20} />
                    </Link>

                    {/* Trust indicators */}
                    <div className="trust-indicators">
                        <span className="trust-label">Trusted by clinics</span>
                        <div className="trust-stars">
                            {[...Array(5)].map((_, i) => (
                                <Star key={i} size={16} fill="#C0C0C0" color="#C0C0C0" />
                            ))}
                            <span className="trust-rating">4.9</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Why Maya Section */}
            <section id="why-maya" className="features-section">
                <div className="section-header">
                    <h2 className="section-title">Why Choose Healix.ai?</h2>
                    <p className="section-subtitle">
                        Benefits designed to maximize your clinic's efficiency and patient satisfaction.
                    </p>
                </div>

                <div className="features-grid">
                    {features.map((feature, index) => (
                        <div key={index} className="feature-card">
                            <div className="feature-icon">
                                <feature.icon size={24} />
                            </div>
                            <h3 className="feature-title">{feature.title}</h3>
                            <p className="feature-description">{feature.description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Multilingual Support */}
            <section id="languages" className="features-section" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
                <div className="section-header">
                    <h2 className="section-title">Maya Speaks Your Patients' Language</h2>
                    <p className="section-subtitle">
                        Our AI voice agent asks callers their preferred language at the start of every call,
                        then continues the entire conversation in that language.
                    </p>
                </div>

                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: '1rem',
                    maxWidth: '900px',
                    margin: '0 auto',
                    padding: '0 1rem'
                }}>
                    {[
                        { native: 'English', code: 'en' },
                        { native: 'हिन्दी Hindi', code: 'hi' },
                        { native: 'தமிழ் Tamil', code: 'ta' },
                        { native: 'తెలుగు Telugu', code: 'te' },
                        { native: 'മലയാളം Malayalam', code: 'ml' },
                        { native: 'اردو Urdu', code: 'ur' },
                        { native: 'ಕನ್ನಡ Kannada', code: 'kn' },
                        { native: 'বাংলা Bengali', code: 'bn' },
                        { native: 'मराठी Marathi', code: 'mr' },
                        { native: 'ગુજરાતી Gujarati', code: 'gu' },
                        { native: 'ਪੰਜਾਬੀ Punjabi', code: 'pa' },
                    ].map((lang) => (
                        <div
                            key={lang.code}
                            className="feature-card"
                            style={{
                                padding: '1rem 1.25rem',
                                textAlign: 'center',
                                fontSize: '0.95rem',
                            }}
                        >
                            {lang.native}
                        </div>
                    ))}
                </div>
            </section>

            {/* Built for India Section */}
            <section id="built-for-india" className="india-section">
                <div className="section-header">
                    <p className="india-badge">Made in India, for India</p>
                    <h2 className="section-title">
                        Why Global Competitors<br />Can't Match Healix.ai
                    </h2>
                    <p className="section-subtitle">
                        International voice AI platforms weren't designed for the Indian healthcare market.
                        Healix.ai was built from the ground up to solve the real problems Indian clinics face every day.
                    </p>
                </div>

                <div className="india-grid">
                    {[
                        {
                            icon: Languages,
                            title: '11 Indian Languages, Natively',
                            description: 'Not just translated scripts — Maya thinks and responds natively in Hindi, Tamil, Telugu, Kannada, and 7 more. Global tools offer English or basic Hindi at best.',
                            vs: 'Global competitors: English-only or broken translations'
                        },
                        {
                            icon: IndianRupee,
                            title: 'Priced for Indian Clinics',
                            description: 'Our pricing is built around Indian clinic economics — not Silicon Valley margins. Pay in INR with plans that make sense for a 2-chair practice or a 50-location chain.',
                            vs: 'Global competitors: $200-500/mo USD pricing'
                        },
                        {
                            icon: MapPin,
                            title: 'Built for Tier 2 & Tier 3 Cities',
                            description: 'Maya works on Indian phone networks and handles the way real patients in Coimbatore, Indore, or Vizag actually speak — mixing languages, using local terms, and switching mid-sentence.',
                            vs: 'Global competitors: Optimized for US/EU accents only'
                        },
                        {
                            icon: Headphones,
                            title: 'India-Based Support',
                            description: 'Get help from a team that understands your workflow, your time zone, and your challenges. No waiting for US business hours or explaining what a "polyclinic" is.',
                            vs: 'Global competitors: Support in US/EU time zones'
                        },
                        {
                            icon: Phone,
                            title: 'Indian Telecom Integration',
                            description: 'Seamless integration with Indian phone systems, ISD/STD codes, and Twilio\'s India infrastructure. Handles caller ID formats, regional area codes, and local number porting.',
                            vs: 'Global competitors: Limited India telecom support'
                        },
                        {
                            icon: Zap,
                            title: 'Zero Learning Curve',
                            description: 'Designed for clinic staff who may not be tech-savvy. Simple dashboard in English and Hindi, WhatsApp-style notifications, and setup that takes under an hour.',
                            vs: 'Global competitors: Complex onboarding built for tech teams'
                        },
                    ].map((item, index) => (
                        <div key={index} className="india-card">
                            <div className="india-card-icon">
                                <item.icon size={24} />
                            </div>
                            <h3 className="india-card-title">{item.title}</h3>
                            <p className="india-card-description">{item.description}</p>
                            <p className="india-card-vs">{item.vs}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Platform Showcase */}
            <section id="features" className="showcase-section">
                <div className="showcase-container">
                    <div className="showcase-text">
                        <h2 className="section-title">
                            Complete Patient Management,<br />One Platform
                        </h2>
                        <p className="section-subtitle">
                            From voice calls to data analytics, Maya handles every aspect
                            of patient intake with seamless precision.
                        </p>
                    </div>
                </div>

                {/* Marquee */}
                <div className="marquee-container">
                    <div className="marquee">
                        {[...marqueeItems, ...marqueeItems].map((item, index) => (
                            <div key={index} className="marquee-item">
                                <Shield size={20} className="marquee-icon" />
                                <span>{item}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section id="how-it-works" className="steps-section">
                <div className="section-header">
                    <h2 className="section-title">How It Works</h2>
                    <p className="section-subtitle">
                        A simple, fast, and secure platform to transform your patient intake in just a few steps.
                    </p>
                </div>

                <div className="steps-grid">
                    {steps.map((step, index) => (
                        <div key={index} className="step-card">
                            <div className="step-number">{step.number}</div>
                            <h3 className="step-title">{step.title}</h3>
                            <p className="step-description">{step.description}</p>
                        </div>
                    ))}
                </div>

            </section>

            {/* Try Maya Demo Section */}
            <section id="try-maya" className="demo-section">
                <div className="section-header">
                    <h2 className="section-title">Experience Maya in Action</h2>
                    <p className="section-subtitle">
                        Talk to Maya right now and see how our AI voice assistant works.
                        Ask about features, benefits, or how Maya can help your clinic.
                    </p>
                </div>

                <DemoAgent />
            </section>

            {/* Testimonials */}
            <section id="testimonials" className="testimonials-section">
                <div className="section-header">
                    <h2 className="section-title">Trusted by Dental Professionals</h2>
                    <p className="section-subtitle">
                        Join a growing community of clinics that trust Maya for seamless patient communication.
                    </p>
                </div>

                <div className="testimonial-carousel">
                    <div className="testimonial-card">
                        <p className="testimonial-quote">
                            "{testimonials[currentTestimonial].quote}"
                        </p>
                        <div className="testimonial-author">
                            <span className="testimonial-avatar">
                                {testimonials[currentTestimonial].avatar}
                            </span>
                            <div className="testimonial-info">
                                <span className="testimonial-name">
                                    {testimonials[currentTestimonial].name}
                                </span>
                                <span className="testimonial-role">
                                    {testimonials[currentTestimonial].role}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="testimonial-nav">
                        <span className="testimonial-counter">
                            {currentTestimonial + 1}/{testimonials.length}
                        </span>
                        <div className="testimonial-arrows">
                            <button onClick={prevTestimonial} className="nav-arrow">
                                <ChevronLeft size={20} />
                            </button>
                            <button onClick={nextTestimonial} className="nav-arrow">
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="faq-section">
                <div className="section-header">
                    <h2 className="section-title">Your Questions, Answered</h2>
                    <p className="section-subtitle">
                        Find everything you need to know about Healix.ai.
                    </p>
                </div>

                <div className="faq-grid">
                    {faqItems.map((item, index) => (
                        <div
                            key={index}
                            className={`faq-item ${openFaq === index ? 'faq-open' : ''}`}
                            onClick={() => toggleFaq(index)}
                        >
                            <div className="faq-question">
                                <span>{item.question}</span>
                                {openFaq === index ? <Minus size={20} /> : <Plus size={20} />}
                            </div>
                            {openFaq === index && (
                                <div className="faq-answer">
                                    {item.answer}
                                </div>
                            )}
                        </div>
                    ))}
                </div>

            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-container">
                    <div className="footer-brand">
                        <Link to="/" className="footer-logo">
                            Healix<span className="logo-dot">.ai</span>
                        </Link>
                        <p className="footer-tagline">
                            AI Voice Assistant for Dental Clinics.
                            Never miss a patient call again.
                        </p>
                    </div>

                    <div className="footer-links">
                        <div className="footer-column">
                            <h4 className="footer-heading">Navigation</h4>
                            {navLinks.map((link) => (
                                <a key={link.href} href={link.href} className="footer-link">
                                    {link.label}
                                </a>
                            ))}
                        </div>

                        <div className="footer-column">
                            <h4 className="footer-heading">Account</h4>
                            <Link to="/auth" className="footer-link">Sign In</Link>
                            <Link to="/auth" className="footer-link">Create Account</Link>
                        </div>
                    </div>
                </div>

                <div className="footer-bottom">
                    <p>© {new Date().getFullYear()} Healix.ai. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
