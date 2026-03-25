/**
 * WhatsApp Service
 * API client for WhatsApp messaging endpoints.
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function sendWhatsApp(payload, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/whatsapp/send`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to send WhatsApp message');
    }
    return res.json();
}

export async function sendPrescriptionWhatsApp(prescriptionId, orgId, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/whatsapp/send-prescription`, {
        method: 'POST',
        body: JSON.stringify({ prescriptionId, orgId }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to send prescription via WhatsApp');
    }
    return res.json();
}

export async function getWhatsAppLogs(locationId, { limit = 50, offset = 0 } = {}, authenticatedFetch) {
    const params = new URLSearchParams({ limit, offset });
    const res = await authenticatedFetch(
        `${API_BASE}/api/whatsapp/logs/${locationId}?${params}`
    );
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load WhatsApp logs');
    }
    return res.json();
}

export async function getWhatsAppTemplates(authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/whatsapp/templates`);
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load WhatsApp templates');
    }
    return res.json();
}
