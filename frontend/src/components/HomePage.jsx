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
    Moon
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
    'HIPAA Compliant',
    'Multi-Clinic Support',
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
        quote: "Maya has transformed how we handle after-hours calls. We're capturing 40% more patient inquiries now.",
        name: 'Dr. Sarah Chen',
        role: 'Owner, Smile Dental Clinic',
        avatar: '👩‍⚕️'
    },
    {
        quote: "The voice agent sounds incredibly natural. Our patients often can't tell they're speaking with AI.",
        name: 'Michael Rodriguez',
        role: 'Practice Manager, Family Dentistry',
        avatar: '👨‍💼'
    },
    {
        quote: "Setup took less than an hour and we saw results on day one. Best investment for our practice.",
        name: 'Dr. Emily Watson',
        role: 'Orthodontist, Watson Orthodontics',
        avatar: '👩‍⚕️'
    }
];

// FAQ data
const faqItems = [
    {
        question: 'What is Maya AI?',
        answer: 'Maya AI is an intelligent voice assistant designed specifically for dental clinics. It answers missed calls, collects patient information, and ensures no inquiry goes unanswered.'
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
        question: 'Which clinics can use Maya?',
        answer: 'Maya is designed for dental practices of all sizes. Whether you\'re a solo practitioner or a multi-location clinic, Maya scales to meet your needs.'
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
        question: 'What does Maya cost?',
        answer: 'We offer flexible pricing based on your clinic\'s call volume. Contact us for a personalized quote that fits your practice needs.'
    }
];

// Navigation links
const navLinks = [
    { label: 'Why Maya?', href: '#why-maya' },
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
                        Maya<span className="logo-dot">.</span>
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

                    <Link to="/auth" className="cta-button navbar-cta">
                        Get Started <ArrowUpRight size={18} />
                    </Link>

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
                            to="/auth"
                            className="cta-button mobile-cta"
                            onClick={() => setMobileMenuOpen(false)}
                        >
                            Get Started <ArrowUpRight size={18} />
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
                    <h2 className="section-title">Why Choose Maya?</h2>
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
                        <Link to="/auth" className="cta-button">
                            Start Free Trial <ArrowUpRight size={18} />
                        </Link>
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

                <div className="steps-cta">
                    <Link to="/auth" className="cta-button">
                        Create Account Now <ArrowUpRight size={18} />
                    </Link>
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
                        Find everything you need to know about Maya AI.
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

                <div className="faq-cta">
                    <Link to="/auth" className="cta-button">
                        Create Account Now <ArrowUpRight size={18} />
                    </Link>
                </div>
            </section>

            {/* CTA Banner */}
            <section className="cta-banner">
                <div className="cta-banner-content">
                    <h2 className="cta-banner-title">
                        Ready to transform your clinic's patient experience?
                    </h2>
                    <p className="cta-banner-subtitle">
                        Join clinics that trust Maya for secure, seamless, and efficient patient communication.
                    </p>
                    <Link to="/auth" className="cta-button cta-button-large">
                        Get Started Now <ArrowUpRight size={22} />
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-container">
                    <div className="footer-brand">
                        <Link to="/" className="footer-logo">
                            Maya<span className="logo-dot">.</span>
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
                    <p>© {new Date().getFullYear()} Maya Dental AI. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
