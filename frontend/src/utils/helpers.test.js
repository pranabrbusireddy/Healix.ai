import { describe, it, expect } from 'vitest';
import { generateId, formatPhoneNumber, formatDate } from './helpers';

describe('generateId', () => {
  it('should generate a unique ID', () => {
    const id1 = generateId();
    const id2 = generateId();

    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
  });

  it('should generate ID with expected format', () => {
    const id = generateId();
    // Should be a combination of timestamp (base36) and random chars
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(10);
  });
});

describe('formatPhoneNumber', () => {
  it('should format 10-digit phone number', () => {
    expect(formatPhoneNumber('5551234567')).toBe('(555) 123-4567');
  });

  it('should handle phone with existing formatting', () => {
    expect(formatPhoneNumber('555-123-4567')).toBe('(555) 123-4567');
  });

  it('should return original if not 10 digits', () => {
    expect(formatPhoneNumber('12345')).toBe('12345');
    expect(formatPhoneNumber('123456789012')).toBe('123456789012');
  });

  it('should handle empty input', () => {
    expect(formatPhoneNumber('')).toBe('');
    expect(formatPhoneNumber(null)).toBe('');
    expect(formatPhoneNumber(undefined)).toBe('');
  });
});

describe('formatDate', () => {
  it('should format date string', () => {
    // Use a date string that won't be affected by timezone
    const result = formatDate('2025-01-15T12:00:00');
    expect(result).toMatch(/Jan/);
    expect(result).toMatch(/15/);
    expect(result).toMatch(/2025/);
  });

  it('should format Date object', () => {
    // Create date with local time to avoid timezone issues
    const result = formatDate(new Date(2025, 5, 20)); // June 20, 2025
    expect(result).toMatch(/Jun/);
    expect(result).toMatch(/20/);
    expect(result).toMatch(/2025/);
  });

  it('should handle empty input', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
  });
});
