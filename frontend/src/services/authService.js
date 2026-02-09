/**
 * Authentication Service
 * Handles login, signup, and session management with Supabase Auth
 */

import { supabase } from './supabaseClient';

// Master admin email (only this user gets master_admin role)
const MASTER_ADMIN_EMAIL = 'ariaclinova@gmail.com';

/**
 * Login with email and password
 */
export async function login(email, password) {
    try {
        console.log('Attempting login:', email);

        // Sign in with Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (authError) {
            console.error('Auth error:', authError);
            throw new Error(authError.message || 'Invalid email or password');
        }

        const user = authData.user;
        console.log('Auth successful, user:', user.id);

        // Get user profile
        let { data: userData, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('auth_id', user.id)
            .single();

        // If no profile exists, create one
        if (userError || !userData) {
            console.log('No profile found, creating one...');
            userData = await createUserProfile(user);
        }

        // Check if active
        if (!userData.active) {
            await supabase.auth.signOut();
            throw new Error('Account is disabled. Please contact administrator.');
        }

        // Create session
        const session = createSessionObject(user, userData);
        localStorage.setItem('maya_session', JSON.stringify(session));

        // Update last login
        await supabase
            .from('users')
            .update({ last_login: new Date().toISOString() })
            .eq('id', userData.id);

        console.log('Login successful:', session.email, '- Role:', session.role);
        return session;
    } catch (error) {
        console.error('Login error:', error);
        throw error;
    }
}

/**
 * Sign up a new clinic admin
 */
export async function signUp({ email, password, firstName, lastName, clinicName }) {
    try {
        console.log('Signing up new user:', email);

        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    first_name: firstName,
                    last_name: lastName
                }
            }
        });

        if (authError) {
            throw new Error(authError.message);
        }

        const user = authData.user;

        // Determine role
        const role = email.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase()
            ? 'master_admin'
            : 'clinic_admin';

        // Create user profile
        const profile = {
            auth_id: user.id,
            email: email,
            username: email.split('@')[0],
            first_name: firstName,
            last_name: lastName,
            role: role,
            clinic_ids: role === 'master_admin' ? ['reddington', 'belle_mead'] : [clinicName || 'pending'],
            permissions: getDefaultPermissions(role),
            active: true
        };

        const { data: userData, error: profileError } = await supabase
            .from('users')
            .insert(profile)
            .select()
            .single();

        if (profileError) {
            console.error('Profile creation error:', profileError);
            // Don't throw - user is created, just profile failed
        }

        return {
            user,
            profile: userData || profile,
            needsConfirmation: !authData.session // If no session, email confirmation needed
        };
    } catch (error) {
        console.error('Signup error:', error);
        throw error;
    }
}

/**
 * Create user profile for authenticated user
 */
async function createUserProfile(authUser) {
    const email = authUser.email;
    const role = email.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase()
        ? 'master_admin'
        : 'clinic_admin';

    const profile = {
        auth_id: authUser.id,
        email: email,
        username: email.split('@')[0],
        first_name: authUser.user_metadata?.first_name || '',
        last_name: authUser.user_metadata?.last_name || '',
        role: role,
        clinic_ids: role === 'master_admin' ? ['reddington', 'belle_mead'] : [],
        permissions: getDefaultPermissions(role),
        active: true
    };

    const { data, error } = await supabase
        .from('users')
        .insert(profile)
        .select()
        .single();

    if (error) {
        console.error('Failed to create profile:', error);
        // Return the profile object even if insert failed
        return profile;
    }

    return data;
}

/**
 * Get default permissions based on role
 */
function getDefaultPermissions(role) {
    if (role === 'master_admin') {
        return {
            canViewAllClinics: true,
            canEditAllClinics: true,
            canManageUsers: true,
            canEditScripts: true,
            canViewAnalytics: true
        };
    }
    return {
        canViewData: true,
        canEditData: true,
        canTestAgents: true,
        canEditScripts: false,
        canViewAnalytics: true
    };
}

/**
 * Create session object from user data
 */
function createSessionObject(authUser, userData) {
    return {
        userId: authUser.id,
        email: authUser.email,
        username: userData.username || authUser.email.split('@')[0],
        firstName: userData.first_name,
        lastName: userData.last_name,
        role: userData.role,
        clinicIds: userData.clinic_ids || [],
        permissions: userData.permissions || {},
        loginTime: Date.now(),
        expiresAt: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
    };
}

/**
 * Logout current user
 */
export async function logout() {
    try {
        await supabase.auth.signOut();
    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        localStorage.removeItem('maya_session');
        localStorage.removeItem('maya_selected_clinic');
        window.location.href = '/';
    }
}

/**
 * Get current session
 */
export async function getSession() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            localStorage.removeItem('maya_session');
            return null;
        }

        // Try localStorage first
        const cached = localStorage.getItem('maya_session');
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed.expiresAt > Date.now()) {
                return parsed;
            }
        }

        // Rebuild from database
        const { data: userData } = await supabase
            .from('users')
            .select('*')
            .eq('auth_id', session.user.id)
            .single();

        if (userData) {
            const newSession = createSessionObject(session.user, userData);
            localStorage.setItem('maya_session', JSON.stringify(newSession));
            return newSession;
        }

        return null;
    } catch (error) {
        console.error('Get session error:', error);
        return null;
    }
}

/**
 * Get session synchronously from localStorage
 */
export function getSessionSync() {
    try {
        const cached = localStorage.getItem('maya_session');
        if (!cached) return null;

        const session = JSON.parse(cached);
        if (session.expiresAt < Date.now()) {
            localStorage.removeItem('maya_session');
            return null;
        }

        return session;
    } catch {
        return null;
    }
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated() {
    return getSessionSync() !== null;
}

/**
 * Check if user is master admin
 */
export function isMasterAdmin() {
    const session = getSessionSync();
    return session?.role === 'master_admin';
}

/**
 * Check if user is clinic admin
 */
export function isClinicAdmin() {
    const session = getSessionSync();
    return session?.role === 'clinic_admin';
}

/**
 * Check if user has permission
 */
export function hasPermission(permission) {
    const session = getSessionSync();
    return session?.permissions?.[permission] === true;
}

/**
 * Get selected clinic for viewing
 */
export function getSelectedClinic() {
    return localStorage.getItem('maya_selected_clinic');
}

/**
 * Set selected clinic for viewing
 */
export function setSelectedClinic(clinicId) {
    localStorage.setItem('maya_selected_clinic', clinicId);
}

/**
 * Get user's accessible clinic IDs
 */
export function getUserClinicIds() {
    const session = getSessionSync();
    return session?.clinicIds || [];
}

// Legacy exports for compatibility
export const isDeveloperAdmin = isMasterAdmin;

export default {
    login,
    signUp,
    logout,
    getSession,
    getSessionSync,
    isAuthenticated,
    isMasterAdmin,
    isClinicAdmin,
    isDeveloperAdmin,
    hasPermission,
    getSelectedClinic,
    setSelectedClinic,
    getUserClinicIds
};
