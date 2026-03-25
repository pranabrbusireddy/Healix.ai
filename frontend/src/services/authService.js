/**
 * Authentication Service
 * Handles login, signup, and session management with Supabase Auth
 * Multi-tenant SaaS: roles are platform_admin, org_owner, clinic_admin, staff
 */

import { supabase } from './supabaseClient';

// Backend API base URL
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * Login with email and password
 */
export async function login(email, password) {
    try {
        // Auth flow started

        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (authError) {
            console.error('Auth error:', authError);
            throw new Error(authError.message || 'Invalid email or password');
        }

        const user = authData.user;
        // Auth successful

        // Get user profile
        let { data: userData, error: userError } = await supabase
            .from('users')
            .select('*')
            .eq('auth_id', user.id)
            .single();

        if (userError || !userData) {
            console.log('No profile found, creating one...');
            userData = await createUserProfile(user);
        }

        if (!userData.active) {
            await supabase.auth.signOut();
            throw new Error('Account is disabled. Please contact administrator.');
        }

        const session = createSessionObject(user, userData);
        localStorage.setItem('healix_session', JSON.stringify(session));

        await supabase
            .from('users')
            .update({ last_login: new Date().toISOString() })
            .eq('id', userData.id);

        // Login complete
        return session;
    } catch (error) {
        console.error('Login error:', error);
        throw error;
    }
}

/**
 * Sign up a new org owner.
 * The backend handles EVERYTHING: auth user creation, org, location, profile.
 * Frontend just sends form data and then logs in with the created credentials.
 */
export async function signUp({ email, password, firstName, lastName, clinicName, city, state, numLocations, specialty }) {
    // 1. Send all data to backend — it creates auth user + org + profile atomically
    let res;
    try {
        res = await fetch(`${API_BASE}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email,
                password,
                firstName,
                lastName,
                clinicName: clinicName || `${firstName}'s Clinic`,
                city: city || '',
                state: state || '',
                numLocations: numLocations || 1,
                specialty: specialty || 'general_practice',
            }),
        });
    } catch (networkErr) {
        console.error('Network error during registration:', networkErr);
        throw new Error('Could not connect to server. Please try again.');
    }

    if (!res.ok) {
        let detail = 'Registration failed. Please try again.';
        try {
            const errBody = await res.json();
            if (errBody.detail) detail = errBody.detail;
        } catch (_) { /* use default */ }
        throw new Error(detail);
    }

    const orgData = await res.json();

    // 2. If backend says verification is needed, return early — don't auto-login yet
    if (orgData.needsVerification) {
        return {
            needsVerification: true,
            email: orgData.email || email,
            orgId: orgData.orgId,
            locationId: orgData.locationId,
        };
    }

    // 3. Log in with the credentials the backend just created
    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (loginError) {
        console.error('Auto-login failed:', loginError);
        throw new Error('Account created but login failed. Please try signing in manually.');
    }

    // 4. Build session from the login data + org info
    const profile = {
        auth_id: loginData.user.id,
        email,
        username: email.split('@')[0],
        first_name: firstName,
        last_name: lastName,
        role: 'org_owner',
        org_id: orgData.orgId || null,
        location_ids: orgData.locationId ? [orgData.locationId] : [],
        permissions: getDefaultPermissions('org_owner'),
        active: true,
    };

    const session = createSessionObject(loginData.user, {
        ...profile,
        id: loginData.user.id,
    });
    localStorage.setItem('healix_session', JSON.stringify(session));

    return {
        user: loginData.user,
        profile,
        orgId: orgData.orgId,
        locationId: orgData.locationId,
        session,
    };
}

/**
 * Create user profile for authenticated user (auto-create on first login)
 */
async function createUserProfile(authUser) {
    const email = authUser.email;
    const role = 'org_owner';

    const profile = {
        auth_id: authUser.id,
        email: email,
        username: email.split('@')[0],
        first_name: authUser.user_metadata?.first_name || '',
        last_name: authUser.user_metadata?.last_name || '',
        role: role,
        org_id: null,
        location_ids: [],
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
        return profile;
    }

    return data;
}

/**
 * Get default permissions based on role
 */
function getDefaultPermissions(role) {
    if (role === 'platform_admin') {
        return {
            canViewAllOrgs: true,
            canEditAllOrgs: true,
            canManageUsers: true,
            canEditScripts: true,
            canViewAnalytics: true
        };
    }
    if (role === 'org_owner') {
        return {
            canViewData: true,
            canEditData: true,
            canTestAgents: true,
            canEditScripts: true,
            canViewAnalytics: true,
            canManageLocations: true,
        };
    }
    // clinic_admin, staff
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
        orgId: userData.org_id || null,
        locationIds: userData.location_ids || [],
        permissions: userData.permissions || {},
        loginTime: Date.now(),
        expiresAt: Date.now() + (24 * 60 * 60 * 1000)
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
        localStorage.removeItem('healix_session');
        localStorage.removeItem('healix_selected_location');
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
            localStorage.removeItem('healix_session');
            return null;
        }

        const cached = localStorage.getItem('healix_session');
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed.expiresAt > Date.now()) {
                return parsed;
            }
        }

        const { data: userData } = await supabase
            .from('users')
            .select('*')
            .eq('auth_id', session.user.id)
            .single();

        if (userData) {
            const newSession = createSessionObject(session.user, userData);
            localStorage.setItem('healix_session', JSON.stringify(newSession));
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
        const cached = localStorage.getItem('healix_session');
        if (!cached) return null;

        const session = JSON.parse(cached);
        if (session.expiresAt < Date.now()) {
            localStorage.removeItem('healix_session');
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
 * Check if user is platform admin
 */
export function isPlatformAdmin() {
    const session = getSessionSync();
    return session?.role === 'platform_admin';
}

/**
 * Check if user is org owner
 */
export function isOrgOwner() {
    const session = getSessionSync();
    return session?.role === 'org_owner';
}

/**
 * Check if user has permission
 */
export function hasPermission(permission) {
    const session = getSessionSync();
    return session?.permissions?.[permission] === true;
}

/**
 * Get selected location for viewing
 */
export function getSelectedLocation() {
    return localStorage.getItem('healix_selected_location');
}

/**
 * Set selected location for viewing
 */
export function setSelectedLocation(locationId) {
    localStorage.setItem('healix_selected_location', locationId);
}

/**
 * Get user's accessible location IDs
 */
export function getUserLocationIds() {
    const session = getSessionSync();
    return session?.locationIds || [];
}

/**
 * Get user's org ID
 */
export function getUserOrgId() {
    const session = getSessionSync();
    return session?.orgId || null;
}

/**
 * Verify email with OTP code
 */
export async function verifyEmail(email, code) {
    const res = await fetch(`${API_BASE}/api/verify/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.detail || data.error || 'Verification failed');
    }
    return data;
}

/**
 * Resend OTP code
 */
export async function resendOTP(email) {
    const res = await fetch(`${API_BASE}/api/verify/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.detail || data.error || 'Failed to resend code');
    }
    return data;
}

/**
 * Check if email is verified
 */
export async function checkVerificationStatus(email) {
    const res = await fetch(`${API_BASE}/api/verify/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.detail || 'Check failed');
    }
    return data.verified;
}

// Legacy exports for compatibility
export const isMasterAdmin = isPlatformAdmin;
export const isDeveloperAdmin = isPlatformAdmin;
export const isClinicAdmin = isOrgOwner;
export const getSelectedClinic = getSelectedLocation;
export const setSelectedClinic = setSelectedLocation;
export const getUserClinicIds = getUserLocationIds;

export default {
    login,
    signUp,
    logout,
    getSession,
    getSessionSync,
    isAuthenticated,
    isPlatformAdmin,
    isOrgOwner,
    isMasterAdmin,
    isDeveloperAdmin,
    isClinicAdmin,
    hasPermission,
    getSelectedLocation,
    setSelectedLocation,
    getUserLocationIds,
    getUserOrgId,
    verifyEmail,
    resendOTP,
    checkVerificationStatus,
};
