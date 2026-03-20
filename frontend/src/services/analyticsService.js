/**
 * Analytics Service
 * API client for the 5 analytics endpoints.
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function fetchAnalytics(locationId, endpoint, days, authenticatedFetch) {
    const res = await authenticatedFetch(
        `${API_BASE}/api/analytics/${locationId}/${endpoint}?days=${days}`
    );
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Failed to load ${endpoint} analytics`);
    }
    return res.json();
}

export async function getAnalyticsOverview(locationId, days, authenticatedFetch) {
    return fetchAnalytics(locationId, 'overview', days, authenticatedFetch);
}

export async function getCallAnalytics(locationId, days, authenticatedFetch) {
    return fetchAnalytics(locationId, 'calls', days, authenticatedFetch);
}

export async function getInquiryAnalytics(locationId, days, authenticatedFetch) {
    return fetchAnalytics(locationId, 'inquiries', days, authenticatedFetch);
}

export async function getPrescriptionAnalytics(locationId, days, authenticatedFetch) {
    return fetchAnalytics(locationId, 'prescriptions', days, authenticatedFetch);
}

export async function getWhatsAppAnalytics(locationId, days, authenticatedFetch) {
    return fetchAnalytics(locationId, 'whatsapp', days, authenticatedFetch);
}
