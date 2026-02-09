import { createContext, useContext, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedClinic, setSelectedClinicState] = useState(null);

    useEffect(() => {
        let isMounted = true;
        let subscription = null;

        // Check for existing session on mount with timeout
        const checkSession = async () => {
            try {
                // Add timeout to prevent infinite loading
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Session check timeout')), 5000)
                );

                const sessionPromise = authService.getSession();
                const session = await Promise.race([sessionPromise, timeoutPromise]).catch(() => null);

                if (isMounted && session) {
                    setUser(session);
                    // Set default clinic
                    if (session.role === 'master_admin') {
                        const saved = authService.getSelectedClinic();
                        setSelectedClinicState(saved || session.clinicIds?.[0] || 'reddington');
                    } else if (session.clinicIds?.length > 0) {
                        setSelectedClinicState(session.clinicIds[0]);
                    }
                }
            } catch (error) {
                console.error('Session check error:', error);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        checkSession();

        // Listen for auth state changes
        // Note: We only handle SIGNED_OUT here; SIGNED_IN is handled by the login() function
        // to avoid race conditions
        try {
            const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
                if (!isMounted) return;
                console.log('Auth state change:', event);

                if (event === 'SIGNED_OUT') {
                    setUser(null);
                    setSelectedClinicState(null);
                }
                // SIGNED_IN is handled by login() function to avoid race conditions
            });
            subscription = data?.subscription;
        } catch (e) {
            console.error('Failed to set up auth listener:', e);
        }

        return () => {
            isMounted = false;
            subscription?.unsubscribe();
        };
    }, []);

    /**
     * Login
     */
    const login = async (email, password) => {
        console.log('AuthContext: Starting login...');
        const session = await authService.login(email, password);
        console.log('AuthContext: Login returned session:', session?.email, session?.role);

        // Update state synchronously
        setUser(session);

        if (session.role === 'master_admin') {
            const saved = authService.getSelectedClinic();
            setSelectedClinicState(saved || session.clinicIds?.[0] || 'reddington');
        } else if (session.clinicIds?.length > 0) {
            setSelectedClinicState(session.clinicIds[0]);
        }

        console.log('AuthContext: State updated, returning session');
        return session;
    };

    /**
     * Sign up
     */
    const signUp = async (userData) => {
        return await authService.signUp(userData);
    };

    /**
     * Logout
     */
    const logout = () => {
        authService.logout();
        setUser(null);
        setSelectedClinicState(null);
    };

    /**
     * Set selected clinic (master admin only)
     */
    const setSelectedClinic = (clinicId) => {
        if (user?.role === 'master_admin') {
            authService.setSelectedClinic(clinicId);
            setSelectedClinicState(clinicId);
        }
    };

    /**
     * Get active clinic ID
     */
    const getActiveClinicId = () => {
        if (!user) return null;
        if (user.role === 'master_admin') {
            return selectedClinic;
        }
        return user.clinicIds?.[0] || null;
    };

    /**
     * Check if master admin
     */
    const isMasterAdmin = () => {
        return user?.role === 'master_admin';
    };

    /**
     * Check if clinic admin
     */
    const isClinicAdmin = () => {
        return user?.role === 'clinic_admin';
    };

    /**
     * Check permission
     */
    const hasPermission = (permission) => {
        return user?.permissions?.[permission] === true;
    };

    const value = {
        user,
        loading,
        isAuthenticated: !!user,
        selectedClinic,
        setSelectedClinic,
        getActiveClinicId,
        login,
        signUp,
        logout,
        isMasterAdmin,
        isClinicAdmin,
        isDeveloperAdmin: isMasterAdmin, // Alias for compatibility
        hasPermission,
    };

    // Show loading spinner while checking auth
    if (loading) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#000000'
            }}>
                <div style={{
                    width: '40px',
                    height: '40px',
                    border: '3px solid rgba(255,255,255,0.1)',
                    borderTopColor: '#06b6d4',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
