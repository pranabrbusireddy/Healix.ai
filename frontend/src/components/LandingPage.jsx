import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { checkVerificationStatus, resendOTP } from '../services/authService';
import { supabase } from '../services/supabaseClient';
import { Mail, Lock, User, Building2, Eye, EyeOff } from 'lucide-react';
import ThemeToggle from './ui/ThemeToggle';
import OTPVerification from './OTPVerification';

export default function LandingPage() {
    const { theme } = useTheme();
    const { login, signUp } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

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
        clinicName: ''
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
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
                    clinicName: formData.clinicName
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
                // Login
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
        // Master admin goes to developer dashboard, clinic admin to clinic dashboard
        const role = session?.role || 'clinic_admin';
        // Route based on role

        // Use replace to prevent back button issues
        if (role === 'platform_admin' || role === 'master_admin' || role === 'developer_admin') {
            navigate('/developer-admin', { replace: true });
        } else {
            navigate('/clinic-admin', { replace: true });
        }

        // Note: setLoading(false) is not called here since component will unmount
    };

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
                {/* Logo */}
                <div className="text-center mb-8">
                    <img
                        src="/healix-logo.png"
                        alt="Healix"
                        className="mx-auto"
                        style={{ height: '7rem', width: '7rem', filter: theme.name === 'dark' ? 'invert(1)' : 'none' }}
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
                        background: theme.name === 'dark'
                            ? theme.bgTertiary
                            : theme.bgCard,
                        border: `1px solid ${theme.border}`,
                        boxShadow: theme.shadowLg
                    }}
                >
                {/* Tab Switcher */}
                <div className="flex mb-8">
                    <button
                        onClick={() => { setIsSignUp(false); setError(''); }}
                        className="flex-1 py-3 text-center font-medium transition-all duration-200"
                        style={{
                            color: !isSignUp ? theme.accentPrimary : theme.textMuted,
                            borderBottom: `2px solid ${!isSignUp ? theme.accentPrimary : 'transparent'}`
                        }}
                    >
                        Sign In
                    </button>
                    <button
                        onClick={() => { setIsSignUp(true); setError(''); }}
                        className="flex-1 py-3 text-center font-medium transition-all duration-200"
                        style={{
                            color: isSignUp ? theme.accentPrimary : theme.textMuted,
                            borderBottom: `2px solid ${isSignUp ? theme.accentPrimary : 'transparent'}`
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
                                        style={{ color: theme.textMuted }}
                                    />
                                    <input
                                        type="text"
                                        name="firstName"
                                        value={formData.firstName}
                                        onChange={handleChange}
                                        required={isSignUp}
                                        placeholder="John"
                                        className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                        style={{
                                            background: theme.bgInput,
                                            border: `1px solid ${theme.border}`,
                                            color: theme.textPrimary
                                        }}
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
                                    placeholder="Doe"
                                    className="w-full px-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                        color: theme.textPrimary
                                    }}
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
                                    style={{ color: theme.textMuted }}
                                />
                                <input
                                    type="text"
                                    name="clinicName"
                                    value={formData.clinicName}
                                    onChange={handleChange}
                                    required={isSignUp}
                                    placeholder="Your Clinic Name"
                                    className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                    style={{
                                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                        color: theme.textPrimary
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Email */}
                    <div>
                        <label className="block text-sm font-medium mb-2" style={{ color: theme.textPrimary }}>
                            Email
                        </label>
                        <div className="relative">
                            <Mail
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5"
                                style={{ color: theme.textMuted }}
                            />
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                placeholder="you@clinic.com"
                                className="w-full pl-10 pr-4 py-3 rounded-lg border focus:outline-none focus:ring-2 transition-all"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                    color: theme.textPrimary
                                }}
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
                                style={{ color: theme.textMuted }}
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
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                    color: theme.textPrimary
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                                style={{ color: theme.textMuted }}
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
                            background: theme.accentPrimary,
                            color: theme.textInverse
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
                <p className="mt-6 text-center text-sm" style={{ color: theme.textMuted }}>
                    {isSignUp
                        ? 'Already have an account? Click Sign In above.'
                        : 'New to Healix.ai? Click Sign Up to get started.'}
                </p>
                </div>

                {/* Copyright */}
                <p className="mt-8 text-center text-sm" style={{ color: theme.textMuted }}>
                    © {new Date().getFullYear()} Healix.ai
                </p>
            </div>
        </div>
    );
}
