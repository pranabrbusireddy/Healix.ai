/**
 * Prescription Service
 * API client for prescription CRUD and PDF operations.
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function createPrescription(data, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/prescriptions`, {
        method: 'POST',
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to create prescription');
    }
    return res.json();
}

export async function getPrescription(id, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/prescriptions/${id}`);
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load prescription');
    }
    return res.json();
}

export async function updatePrescription(id, data, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/prescriptions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to update prescription');
    }
    return res.json();
}

export async function getPrescriptionPdf(id, authenticatedFetch) {
    const res = await authenticatedFetch(`${API_BASE}/api/prescriptions/${id}/pdf`);
    if (!res.ok) {
        throw new Error('Failed to load PDF');
    }
    return res.blob();
}

export async function listPrescriptions(locationId, limit, offset, authenticatedFetch) {
    const params = new URLSearchParams({ limit, offset });
    const res = await authenticatedFetch(
        `${API_BASE}/api/prescriptions/location/${locationId}?${params}`
    );
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load prescriptions');
    }
    return res.json();
}

export async function getSpecialtyTemplates(specialtyKey, authenticatedFetch) {
    const res = await authenticatedFetch(
        `${API_BASE}/api/prescriptions/templates/${specialtyKey}`
    );
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load templates');
    }
    return res.json();
}
