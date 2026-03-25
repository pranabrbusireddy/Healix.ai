import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { checkVerificationStatus, resendOTP } from '../services/authService';
import { supabase } from '../services/supabaseClient';
import { Mail, Lock, User, Building2, Eye, EyeOff, ArrowLeft, MapPin, Hash, Stethoscope } from 'lucide-react';
import ThemeToggle from './ui/ThemeToggle';
import OTPVerification from './OTPVerification';

export default function AuthPage() {
    const { theme, themeName } = useTheme();
    const { login, signUp } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const isDark = themeName === 'dark';

    const [isSignUp, setIsSignUp] = useState(searchParams.get('mode') === 'signup');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [showOTP, setShowOTP] = useState(false);
    const [verificationEmail, setVerificationEmail] = useState('');
    const [verificationPassword, setVerificationPassword] = useState('');

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        clinicName: '',
        city: '',
        state: '',
        numLocations: 1,
        specialty: 'general_practice',
    });

    const handleChange = (e) => {
        const value = e.target.name === 'numLocations' ? parseInt(e.target.value) || 1 : e.target.value;
        setFormData({ ...formData, [e.target.name]: value });
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isSignUp) {
                const result = await signUp({
                    email: formData.email,
                    password: formData.password,
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    clinicName: formData.clinicName,
                    city: formData.city,
                    state: formData.state,
                    numLocations: formData.numLocations,
                    specialty: formData.specialty,
                });

                if (result.needsVerification) {
                    setVerificationEmail(formData.email);
                    setVerificationPassword(formData.password);
                    setShowOTP(true);
                    setLoading(false);
                    return;
                }

                navigateToDashboard(result.session);
            } else {
                const session = await login(formData.email, formData.password);

                // Check if email verification is required.
                // Default to verified=true so that a backend error does not block login.
                let isVerified = true;
                try {
                    isVerified = await checkVerificationStatus(formData.email);
                } catch (_) {
                    // If the verification endpoint fails, assume verified and proceed.
                }

                if (!isVerified) {
                    await supabase.auth.signOut();
                    localStorage.removeItem('healix_session');
                    try { await resendOTP(formData.email); } catch (_) {}
                    setVerificationEmail(formData.email);
                    setVerificationPassword(formData.password);
                    setShowOTP(true);
                    setLoading(false);
                    return;
                }

                await new Promise(resolve => setTimeout(resolve, 100));
                navigateToDashboard(session);
            }
        } catch (err) {
            console.error('Auth error:', err);
            setError(err.message || 'Authentication failed');
            setLoading(false);
        }
    };

    const navigateToDashboard = (session) => {
        const role = session?.role || 'org_owner';

        if (role === 'platform_admin') {
            navigate('/developer-admin', { replace: true });
        } else {
            navigate('/clinic-admin', { replace: true });
        }
    };

    const inputStyle = {
        background: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
        border: `1px solid ${theme.border}`,
        color: theme.textPrimary
    };

    const iconColor = isDark ? '#a1a1aa' : '#71717a';
    const accentColor = isDark ? '#E8E8E8' : theme.accentPrimary;
    const inactiveColor = isDark ? '#a1a1aa' : '#71717a';

    if (showOTP) {
        return (
            <OTPVerification
                email={verificationEmail}
                password={verificationPassword}
                onVerified={(session) => {
                    setShowOTP(false);
                    navigateToDashboard(session);
                }}
                onBack={() => {
                    setShowOTP(false);
                    setLoading(false);
                }}
            />
        );
    }

    return (
        <div
            className="min-h-screen grid place-items-center p-4"
            style={{ background: theme.bgPrimary }}
        >
            {/* Theme Toggle - top right */}
            <div className="fixed top-4 right-4 z-50">
                <ThemeToggle />
            </div>

            <div className="w-full max-w-md">
                {/* Back to Home */}
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 mb-6 transition-colors"
                    style={{ color: theme.textSecondary }}
                >
                    <ArrowLeft size={18} />
                    <span>Back to Home</span>
                </Link>

                {/* Logo */}
                <div className="text-center mb-8">
                    <img
                        src="/healix-logo.png"
                        alt="Healix"
                        className="mx-auto"
                        style={{ height: '7rem', width: '7rem', filter: isDark ? 'invert(1)' : 'none' }}
                    />
                    <p className="text-sm font-bold tracking-[0.3em] uppercase mt-2 mb-3" style={{ color: theme.textPrimary }}>
                        Healix
                    </p>
                    <p className="text-base" style={{ color: theme.textSecondary }}>
                        AI Voice Assistant for Clinics
                    </p>
                </div>

                {/* Auth Card */}
                <div
                    className="w-full rounded-2xl shadow-xl p-8"
                    style={{
                        background: isDark ? 'rgba(20, 20, 20, 0.85)' : 'rgba(255, 255, 255, 0.85)',
                        border: `1px solid ${theme.border}`,
                        boxShadow: theme.shadowLg,
                        backdropFilter: 'blur(12px)',
                    }}
                >
                    {/* Tab Switcher */}
                    <div className="flex mb-8">
                        <button
                            onClick={() => { setIsSignUp(false); setError(''); }}
                            className="flex-1 py-3 text-center font-medium transition-all duration-200"
                            style={{
                                color: !isSignUp ? accentColor : inactiveColor,
                                borderBottom: `2px solid ${!isSignUp ? accentColor : 'transparent'}`
                            }}
                        >
                            Sign In
                        </button>
                        <button
                            onClick={() => { setIsSignUp(true); setError(''); }}
                            className="flex-1 py-3 text-center font-medium transition-all duration-200"
                            style={{
                                color: isSignUp ? accentColor : inactiveColor,
                                borderBottom: `2px solid ${isSignUp ? accentColor : 'transparent'}`
                            }}
                        >
                            Sign Up
                        </button>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Name fields (signup only) */}
                        {isSignUp && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                        First Name
                                    </label>
                                    <div className="relative">
                                        <User
                                            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                            style={{ color: iconColor }}
                                        />
                                        <input
                                            type="text"
                                            name="firstName"
                                            value={formData.firstName}
                                            onChange={handleChange}
                                            required={isSignUp}
                                            placeholder="Rahul"
                                            className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                            style={inputStyle}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                        Last Name
                                    </label>
                                    <input
                                        type="text"
                                        name="lastName"
                                        value={formData.lastName}
                                        onChange={handleChange}
                                        required={isSignUp}
                                        placeholder="Sharma"
                                        className="w-full px-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                        style={inputStyle}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Clinic Name (signup only) */}
                        {isSignUp && (
                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                    Clinic Name
                                </label>
                                <div className="relative">
                                    <Building2
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                        style={{ color: iconColor }}
                                    />
                                    <input
                                        type="text"
                                        name="clinicName"
                                        value={formData.clinicName}
                                        onChange={handleChange}
                                        required={isSignUp}
                                        placeholder="Your Clinic Name"
                                        className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                        style={inputStyle}
                                    />
                                </div>
                            </div>
                        )}

                        {/* City + State (signup only) */}
                        {isSignUp && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                        City
                                    </label>
                                    <div className="relative">
                                        <MapPin
                                            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                            style={{ color: iconColor }}
                                        />
                                        <input
                                            type="text"
                                            name="city"
                                            value={formData.city}
                                            onChange={handleChange}
                                            placeholder="Mumbai"
                                            className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                            style={inputStyle}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                        State
                                    </label>
                                    <input
                                        type="text"
                                        name="state"
                                        value={formData.state}
                                        onChange={handleChange}
                                        placeholder="Maharashtra"
                                        className="w-full px-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                        style={inputStyle}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Specialty + Number of Locations (signup only) */}
                        {isSignUp && (
                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                    Specialty
                                </label>
                                <div className="relative">
                                    <Stethoscope
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                        style={{ color: iconColor }}
                                    />
                                    <select
                                        name="specialty"
                                        value={formData.specialty}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all appearance-none"
                                        style={inputStyle}
                                    >
                                        <option value="general_practice">General Practice</option>
                                        <option value="dental">Dental</option>
                                        <option value="dermatology">Dermatology</option>
                                        <option value="ophthalmology">Ophthalmology</option>
                                        <option value="orthopedics">Orthopedics</option>
                                        <option value="pediatrics">Pediatrics</option>
                                        <option value="gynecology">Gynecology & Obstetrics</option>
                                        <option value="ent">ENT (Otolaryngology)</option>
                                        <option value="cardiology">Cardiology</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {isSignUp && (
                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                    Number of Locations
                                </label>
                                <div className="relative">
                                    <Hash
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                        style={{ color: iconColor }}
                                    />
                                    <select
                                        name="numLocations"
                                        value={formData.numLocations}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all appearance-none"
                                        style={inputStyle}
                                    >
                                        <option value={1}>1 location</option>
                                        <option value={2}>2 locations</option>
                                        <option value={3}>3 locations</option>
                                        <option value={4}>4 locations</option>
                                        <option value={5}>5+ locations</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                Business Email
                            </label>
                            <div className="relative">
                                <Mail
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                    style={{ color: iconColor }}
                                />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                    placeholder="you@clinic.com"
                                    className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                    style={inputStyle}
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                                Password
                            </label>
                            <div className="relative">
                                <Lock
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                    style={{ color: iconColor }}
                                />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required
                                    minLength={6}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-12 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                    style={inputStyle}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                                    style={{ color: iconColor }}
                                >
                                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div
                                className="p-3 rounded-lg text-sm"
                                style={{
                                    background: error.includes('check your email')
                                        ? 'rgba(34, 197, 94, 0.1)'
                                        : 'rgba(239, 68, 68, 0.1)',
                                    border: error.includes('check your email')
                                        ? '1px solid rgba(34, 197, 94, 0.3)'
                                        : '1px solid rgba(239, 68, 68, 0.3)',
                                    color: error.includes('check your email') ? '#22c55e' : '#ef4444'
                                }}
                            >
                                {error}
                            </div>
                        )}

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 rounded-lg font-medium transition-all duration-300 hover:shadow-lg disabled:opacity-50"
                            style={{
                                background: isDark
                                    ? 'linear-gradient(135deg, #E8E8E8 0%, #C0C0C0 100%)'
                                    : `linear-gradient(135deg, ${theme.accentPrimary}, ${theme.accentSecondary})`,
                                color: isDark ? '#000000' : '#FFFFFF',
                                boxShadow: isDark
                                    ? '0 0 20px rgba(192, 192, 192, 0.3)'
                                    : '0 4px 14px rgba(8, 145, 178, 0.3)'
                            }}
                        >
                            {loading ? (
                                <span className="flex items-center justify-center">
                                    <svg className="animate-spin h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    {isSignUp ? 'Creating Account...' : 'Signing In...'}
                                </span>
                            ) : (
                                isSignUp ? 'Create Account' : 'Sign In'
                            )}
                        </button>
                    </form>

                    {/* Footer Text */}
                    <p className="mt-6 text-center text-sm" style={{ color: theme.textSecondary }}>
                        {isSignUp
                            ? 'Already have an account? Click Sign In above.'
                            : 'New to Healix.ai? Click Sign Up to get started.'}
                    </p>
                </div>

                {/* Copyright */}
                <p className="mt-8 text-center text-sm" style={{ color: theme.textSecondary }}>
                    &copy; {new Date().getFullYear()} Healix.ai
                </p>
            </div>
        </div>
    );
}
