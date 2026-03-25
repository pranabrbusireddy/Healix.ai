/**
 * Admin Service
 * API client for platform admin endpoints (/api/admin/*)
 */

import { supabase } from './supabaseClient';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function adminFetch(path, options = {}) {
    // Inject auth token from Supabase session
    const { data: { session } } = await supabase.auth.getSession();
    const authHeaders = session?.access_token
        ? { 'Authorization': `Bearer ${session.access_token}` }
        : {};

    const res = await fetch(`${API_URL}/api/admin${path}`, {
        headers: { 'Content-Type': 'application/json', ...authHeaders, ...options.headers },
        ...options,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || `Request failed: ${res.status}`);
    }
    return res.json();
}

// ------------------------------------------------------------------ //
// Clinic Management
// ------------------------------------------------------------------ //

export async function getAllClinics({ status, search, limit = 50, offset = 0 } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    params.set('limit', limit);
    params.set('offset', offset);
    return adminFetch(`/clinics?${params}`);
}

export async function getClinicDetail(orgId) {
    return adminFetch(`/clinics/${orgId}`);
}

export async function activateClinic(orgId, adminUserId) {
    return adminFetch(`/clinics/${orgId}/activate`, {
        method: 'POST',
        body: JSON.stringify({ adminUserId }),
    });
}

export async function suspendClinic(orgId, adminUserId, reason = '') {
    return adminFetch(`/clinics/${orgId}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ adminUserId, reason }),
    });
}

export async function reactivateClinic(orgId, adminUserId) {
    return adminFetch(`/clinics/${orgId}/reactivate`, {
        method: 'POST',
        body: JSON.stringify({ adminUserId }),
    });
}

// ------------------------------------------------------------------ //
// Twilio Number Pool
// ------------------------------------------------------------------ //

export async function getTwilioPool() {
    return adminFetch('/twilio/pool');
}

export async function searchTwilioNumbers(country = 'US', areaCode, limit = 10) {
    const params = new URLSearchParams({ country, limit });
    if (areaCode) params.set('area_code', areaCode);
    return adminFetch(`/twilio/search?${params}`);
}

export async function purchaseNumbers(country = 'US', quantity = 5, areaCode) {
    return adminFetch('/twilio/pool/purchase', {
        method: 'POST',
        body: JSON.stringify({ country, quantity, areaCode }),
    });
}

export async function assignNumber(locationId, poolNumberId) {
    return adminFetch(`/twilio/assign/${locationId}`, {
        method: 'POST',
        body: JSON.stringify({ poolNumberId }),
    });
}

// ------------------------------------------------------------------ //
// Billing
// ------------------------------------------------------------------ //

export async function getBillingOverview() {
    return adminFetch('/billing/overview');
}

export async function getClinicBilling(orgId) {
    return adminFetch(`/billing/${orgId}`);
}

export async function updateClinicPlan(orgId, plan) {
    return adminFetch(`/billing/${orgId}/update-plan`, {
        method: 'POST',
        body: JSON.stringify({ plan }),
    });
}

// ------------------------------------------------------------------ //
// Platform Stats
// ------------------------------------------------------------------ //

export async function getPlatformStats() {
    return adminFetch('/stats');
}
