export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const chatWithAgent = async (message) => {
    const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
    });
    if (!res.ok) throw new Error("API call failed");
    return res.json();
};

export const resetAgent = async () => {
    await fetch(`${API_URL}/reset`, { method: 'POST' });
};
