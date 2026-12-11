import { describe, expect, it } from 'vitest';
import {
  capitalize,
  formatCurrency,
  formatDate,
  isValidEmail,
  parseApiError,
  truncate,
} from '@/core/utils';

describe('Core Utils', () => {
  it('formats valid dates and returns empty string for invalid dates', () => {
    expect(formatDate('2026-01-15T00:00:00Z')).toContain('2026');
    expect(formatDate('invalid-date')).toBe('');
  });

  it('formats currency cleanly', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('truncates, capitalizes, and validates emails', () => {
    expect(truncate('hello world', 5)).toBe('hello...');
    expect(capitalize('hELLO')).toBe('Hello');
    expect(isValidEmail('founder@example.com')).toBe(true);
    expect(isValidEmail('invalid')).toBe(false);
  });

  it('extracts message from mixed error shapes', () => {
    expect(parseApiError(new Error('boom'))).toBe('boom');
    expect(parseApiError({ message: 'structured error' })).toBe('structured error');
    expect(parseApiError('plain string')).toBe('plain string');
    expect(parseApiError(42)).toBe('An unexpected error occurred');
  });
});
