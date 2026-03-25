/**
 * CSV Export Utility
 * Generates CSV files from arrays of objects and triggers browser download.
 */

function escapeCSV(value) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
}

/**
 * Convert array of objects to CSV string.
 * @param {Array<Object>} data - Row objects
 * @param {Array<{key: string, label: string}>} columns - Column definitions
 * @returns {string} CSV content
 */
export function arrayToCSV(data, columns) {
    const header = columns.map(col => escapeCSV(col.label)).join(',');
    const rows = data.map(row =>
        columns.map(col => escapeCSV(row[col.key])).join(',')
    );
    return [header, ...rows].join('\n');
}

/**
 * Trigger browser download of a CSV string.
 * @param {string} csvString - CSV content
 * @param {string} filename - e.g. "inquiries_2026-03-17.csv"
 */
export function downloadCSV(csvString, filename) {
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
