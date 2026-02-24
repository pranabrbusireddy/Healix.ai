import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Activity } from 'lucide-react';

export default function Register() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { signUp } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        console.log("Register: Attempting registration for", email);
        setLoading(true);
        setError(null);

        try {
            const { error } = await signUp({ email, password });
            if (error) {
                console.error("Register: Supabase error:", error);
                throw error;
            }
            console.log("Register: Success, navigating to simulation");
            navigate('/simulation'); // Or login, depending on flow
        } catch (err) {
            console.error("Register: Caught error:", err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-warm-veil dark:bg-dark-bg p-4 animate-fade-in relative overflow-hidden transition-colors duration-300">
            {/* Background Orbs */}
            <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-accent-success/10 dark:bg-accent-success/10 rounded-full blur-[100px] -z-10 animate-float"></div>
            <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-primary/20 dark:bg-primary/20 rounded-full blur-[100px] -z-10 animate-float" style={{ animationDelay: '1.5s' }}></div>

            <div className="glass-panel w-full max-w-md p-8 relative animate-fade-in-up">
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-2 mb-6">
                        <h2 className="text-3xl font-display font-black tracking-tighter uppercase text-gray-900 dark:text-warm-veil hover:scale-105 transition-transform duration-300 cursor-default">
                            Healix.ai
                        </h2>
                    </div>

                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create Account</h2>
                    <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">Join the dental revolution</p>
                </div>

                {error && (
                    <div className="bg-accent-error/10 text-accent-error p-3 rounded-lg mb-6 text-sm text-center animate-scale-in">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 ml-1">Email</label>
                        <div className="relative group">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 group-focus-within:text-primary transition-colors" size={18} />
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="input-field pl-10 transition-all duration-300 focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                placeholder="doctor@clinic.com"
                            />
                        </div>
                    </div>

                    <div className="space-y-1 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 ml-1">Password</label>
                        <div className="relative group">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 group-focus-within:text-primary transition-colors" size={18} />
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input-field pl-10 transition-all duration-300 focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                placeholder="••••••••"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full py-3 mt-4 flex justify-center items-center gap-2 animate-fade-in-up"
                        style={{ animationDelay: '0.3s' }}
                    >
                        {loading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span> : 'Register'}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
                    Already have an account?{' '}
                    <Link to="/login" className="text-primary hover:text-primary-hover font-medium hover:underline transition-all">
                        Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
}
