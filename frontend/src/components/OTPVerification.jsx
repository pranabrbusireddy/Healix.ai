import { useState, useRef, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { verifyEmail, resendOTP, login } from '../services/authService';
import { ShieldCheck, ArrowLeft, Loader2 } from 'lucide-react';

/**
 * OTP Verification Screen
 * Shows after registration — user enters 6-digit code sent to their email.
 */
export default function OTPVerification({ email, password, onVerified, onBack }) {
    const { theme } = useTheme();
    const [digits, setDigits] = useState(['', '', '', '', '', '']);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(60);
    const [resendMessage, setResendMessage] = useState('');
    const inputRefs = useRef([]);

    // Countdown timer for resend
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setTimeout(() => setResendCooldown(prev => prev - 1), 1000);
        return () => clearTimeout(timer);
    }, [resendCooldown]);

    const handleDigitChange = (index, value) => {
        if (value && !/^\d$/.test(value)) return;

        const newDigits = [...digits];
        newDigits[index] = value;
        setDigits(newDigits);
        setError('');

        // Auto-advance to next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-submit when all 6 digits filled
        if (value && index === 5 && newDigits.every(d => d !== '')) {
            handleVerify(newDigits.join(''));
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !digits[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (pasted.length === 0) return;

        const newDigits = [...digits];
        for (let i = 0; i < 6; i++) {
            newDigits[i] = pasted[i] || '';
        }
        setDigits(newDigits);
        setError('');

        // Focus last filled input
        const lastIndex = Math.min(pasted.length, 6) - 1;
        inputRefs.current[lastIndex]?.focus();

        // Auto-submit if all 6 digits pasted
        if (pasted.length === 6) {
            handleVerify(pasted);
        }
    };

    const handleVerify = async (code) => {
        if (!code || code.length !== 6) {
            code = digits.join('');
        }
        if (code.length !== 6) {
            setError('Please enter all 6 digits');
            return;
        }

        setLoading(true);
        setError('');

        try {
            await verifyEmail(email, code);

            // Email verified — now log in
            const session = await login(email, password);
            onVerified(session);
        } catch (err) {
            setError(err.message || 'Verification failed');
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (resendCooldown > 0) return;

        try {
            await resendOTP(email);
            setResendCooldown(60);
            setResendMessage('New code sent!');
            setError('');
            setDigits(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
            setTimeout(() => setResendMessage(''), 3000);
        } catch (err) {
            setError(err.message || 'Failed to resend code');
        }
    };

    const maskedEmail = email
        ? email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + '*'.repeat(b.length) + c)
        : '';

    return (
        <div
            className="min-h-screen flex items-center justify-center p-4"
            style={{ background: theme.bgPrimary }}
        >
            <div
                className="w-full max-w-md rounded-2xl p-8"
                style={{
                    background: theme.name === 'dark' ? 'rgba(24, 24, 27, 0.9)' : '#ffffff',
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.shadowLg,
                }}
            >
                {/* Header */}
                <div className="text-center mb-8">
                    <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                        style={{ background: `${theme.accentPrimary}20` }}
                    >
                        <ShieldCheck size={32} style={{ color: theme.accentPrimary }} />
                    </div>
                    <h1 className="text-2xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                        Verify Your Email
                    </h1>
                    <p className="text-sm" style={{ color: theme.textMuted }}>
                        We sent a 6-digit code to <strong style={{ color: theme.textSecondary }}>{maskedEmail}</strong>
                    </p>
                </div>

                {/* OTP Inputs */}
                <div className="flex justify-center gap-3 mb-6">
                    {digits.map((digit, i) => (
                        <input
                            key={i}
                            ref={el => inputRefs.current[i] = el}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={e => handleDigitChange(i, e.target.value)}
                            onKeyDown={e => handleKeyDown(i, e)}
                            onPaste={i === 0 ? handlePaste : undefined}
                            disabled={loading}
                            autoFocus={i === 0}
                            className="w-12 h-14 text-center text-2xl font-bold rounded-xl outline-none transition-all duration-200"
                            style={{
                                background: theme.bgInput,
                                border: `2px solid ${digit ? theme.accentPrimary : theme.border}`,
                                color: theme.textPrimary,
                                caretColor: theme.accentPrimary,
                            }}
                            onFocus={e => {
                                e.target.style.borderColor = theme.accentPrimary;
                                e.target.style.boxShadow = `0 0 0 3px ${theme.accentPrimary}30`;
                            }}
                            onBlur={e => {
                                e.target.style.borderColor = digit ? theme.accentPrimary : theme.border;
                                e.target.style.boxShadow = 'none';
                            }}
                        />
                    ))}
                </div>

                {/* Error */}
                {error && (
                    <div
                        className="text-center text-sm mb-4 p-3 rounded-lg"
                        style={{ background: theme.errorBg, color: theme.error }}
                    >
                        {error}
                    </div>
                )}

                {/* Success message for resend */}
                {resendMessage && (
                    <div
                        className="text-center text-sm mb-4 p-3 rounded-lg"
                        style={{ background: theme.successBg, color: theme.success }}
                    >
                        {resendMessage}
                    </div>
                )}

                {/* Verify Button */}
                <button
                    onClick={() => handleVerify()}
                    disabled={loading || digits.some(d => d === '')}
                    className="w-full py-3 rounded-xl font-semibold text-white transition-all duration-200 flex items-center justify-center gap-2"
                    style={{
                        background: loading || digits.some(d => d === '')
                            ? theme.textMuted
                            : theme.accentPrimary,
                        cursor: loading || digits.some(d => d === '') ? 'not-allowed' : 'pointer',
                    }}
                >
                    {loading ? (
                        <>
                            <Loader2 size={18} className="animate-spin" />
                            Verifying...
                        </>
                    ) : (
                        'Verify Email'
                    )}
                </button>

                {/* Resend */}
                <div className="text-center mt-6">
                    <p className="text-sm" style={{ color: theme.textMuted }}>
                        Didn't receive the code?{' '}
                        {resendCooldown > 0 ? (
                            <span style={{ color: theme.textSecondary }}>
                                Resend in {resendCooldown}s
                            </span>
                        ) : (
                            <button
                                onClick={handleResend}
                                className="font-semibold hover:underline"
                                style={{ color: theme.accentPrimary }}
                            >
                                Resend Code
                            </button>
                        )}
                    </p>
                </div>

                {/* Back */}
                {onBack && (
                    <button
                        onClick={onBack}
                        className="flex items-center gap-1 mx-auto mt-6 text-sm hover:underline"
                        style={{ color: theme.textMuted }}
                    >
                        <ArrowLeft size={14} />
                        Back to sign up
                    </button>
                )}
            </div>
        </div>
    );
}
