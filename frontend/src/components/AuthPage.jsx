import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, Building2, Eye, EyeOff, ArrowLeft, MapPin, Hash } from 'lucide-react';

export default function AuthPage() {
    const { theme } = useTheme();
    const { login, signUp } = useAuth();
    const navigate = useNavigate();

    const [isSignUp, setIsSignUp] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        clinicName: '',
        city: '',
        state: '',
        numLocations: 1,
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
                });

                if (result.needsConfirmation) {
                    setError('Please check your email to confirm your account.');
                    setIsSignUp(false);
                    setLoading(false);
                } else {
                    const session = await login(formData.email, formData.password);
                    await new Promise(resolve => setTimeout(resolve, 100));
                    navigateToDashboard(session);
                }
            } else {
                const session = await login(formData.email, formData.password);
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
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        color: '#FFFFFF'
    };

    return (
        <div
            className="min-h-screen grid place-items-center p-4"
            style={{ background: '#000000' }}
        >
            <div className="w-full max-w-md">
                {/* Back to Home */}
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 mb-6 text-gray-400 hover:text-white transition-colors"
                >
                    <ArrowLeft size={18} />
                    <span>Back to Home</span>
                </Link>

                {/* Logo */}
                <div className="text-center mb-8">
                    <h1 className="text-5xl font-bold mb-2 text-white">
                        Healix<span style={{ color: '#C0C0C0' }}>.ai</span>
                    </h1>
                    <p className="text-lg text-gray-400">
                        AI Voice Assistant for Dental Clinics
                    </p>
                </div>

                {/* Auth Card */}
                <div
                    className="w-full rounded-2xl shadow-xl p-8"
                    style={{
                        background: 'rgba(20, 20, 20, 0.8)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        boxShadow: '0 0 40px rgba(192, 192, 192, 0.1)'
                    }}
                >
                    {/* Tab Switcher */}
                    <div className="flex mb-8">
                        <button
                            onClick={() => { setIsSignUp(false); setError(''); }}
                            className="flex-1 py-3 text-center font-medium transition-all duration-200"
                            style={{
                                color: !isSignUp ? '#C0C0C0' : '#666666',
                                borderBottom: `2px solid ${!isSignUp ? '#C0C0C0' : 'transparent'}`
                            }}
                        >
                            Sign In
                        </button>
                        <button
                            onClick={() => { setIsSignUp(true); setError(''); }}
                            className="flex-1 py-3 text-center font-medium transition-all duration-200"
                            style={{
                                color: isSignUp ? '#C0C0C0' : '#666666',
                                borderBottom: `2px solid ${isSignUp ? '#C0C0C0' : 'transparent'}`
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
                                    <label className="block text-sm font-medium mb-2 text-white">
                                        First Name
                                    </label>
                                    <div className="relative">
                                        <User
                                            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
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
                                    <label className="block text-sm font-medium mb-2 text-white">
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
                                <label className="block text-sm font-medium mb-2 text-white">
                                    Clinic Name
                                </label>
                                <div className="relative">
                                    <Building2
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
                                    />
                                    <input
                                        type="text"
                                        name="clinicName"
                                        value={formData.clinicName}
                                        onChange={handleChange}
                                        required={isSignUp}
                                        placeholder="Your Dental Clinic"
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
                                    <label className="block text-sm font-medium mb-2 text-white">
                                        City
                                    </label>
                                    <div className="relative">
                                        <MapPin
                                            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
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
                                    <label className="block text-sm font-medium mb-2 text-white">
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

                        {/* Number of Locations (signup only) */}
                        {isSignUp && (
                            <div>
                                <label className="block text-sm font-medium mb-2 text-white">
                                    Number of Locations
                                </label>
                                <div className="relative">
                                    <Hash
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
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
                            <label className="block text-sm font-medium mb-2 text-white">
                                Business Email
                            </label>
                            <div className="relative">
                                <Mail
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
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
                            <label className="block text-sm font-medium mb-2 text-white">
                                Password
                            </label>
                            <div className="relative">
                                <Lock
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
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
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-500"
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
                                background: 'linear-gradient(135deg, #E8E8E8 0%, #C0C0C0 100%)',
                                color: '#000000',
                                boxShadow: '0 0 20px rgba(192, 192, 192, 0.3)'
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
                    <p className="mt-6 text-center text-sm text-gray-500">
                        {isSignUp
                            ? 'Already have an account? Click Sign In above.'
                            : 'New to Healix.ai? Click Sign Up to get started.'}
                    </p>
                </div>

                {/* Copyright */}
                <p className="mt-8 text-center text-sm text-gray-600">
                    &copy; {new Date().getFullYear()} Healix.ai
                </p>
            </div>
        </div>
    );
}
