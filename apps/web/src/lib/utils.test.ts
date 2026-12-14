import { describe, it, expect } from 'vitest';
import { cn, formatCurrency, formatDate, formatDateTime } from './utils';

describe('utils', () => {
  describe('cn', () => {
    it('should merge class names', () => {
      expect(cn('a', 'b', 'c')).toBe('a b c');
    });

    it('should handle conditional classes', () => {
      expect(cn('a', true && 'b', false && 'c')).toBe('a b');
    });

    it('should handle tailwind merge', () => {
      expect(cn('p-2', 'p-4')).toBe('p-4');
    });
  });

  describe('formatCurrency', () => {
    it('should format USD currency', () => {
      expect(formatCurrency(1000)).toBe('$1,000.00');
    });

    it('should format with custom currency', () => {
      expect(formatCurrency(1000, 'EUR')).toBe('€1,000.00');
    });

    it('should format with custom locale', () => {
      // German locale uses non-breaking space
      expect(formatCurrency(1000, 'USD', 'de-DE')).toBe('1.000,00\u00A0$');
    });
  });

  describe('formatDate', () => {
    it('should format date', () => {
      const date = new Date('2024-01-15');
      expect(formatDate(date)).toBe('Jan 15, 2024');
    });

    it('should format date string', () => {
      expect(formatDate('2024-01-15')).toBe('Jan 15, 2024');
    });

    it('should handle custom options', () => {
      const date = new Date('2024-01-15');
      expect(formatDate(date, { month: 'long' })).toBe('January 15, 2024');
    });
  });

  describe('formatDateTime', () => {
    it('should format date with time', () => {
      const date = new Date('2024-01-15T10:30:00');
      const result = formatDateTime(date);
      expect(result).toContain('Jan 15, 2024');
      expect(result).toContain('10:30');
    });
  });
});
